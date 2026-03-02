import { CommonModule } from '@angular/common';
import { CdkDragDrop, DragDropModule, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';
import { Component, DestroyRef, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Project, Task, TaskPriority, TaskStatus, User } from '../../core/models/app.models';
import { AuthService } from '../../core/services/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { TaskService } from '../../core/services/task.service';
import { UserService } from '../../core/services/user.service';

interface BoardColumn {
  status: TaskStatus;
  tasks: Task[];
}

interface TaskDetails {
  summary: string | null;
  userStory: string | null;
  acceptanceCriteria: string[];
}

@Component({
  selector: 'app-board-page',
  standalone: true,
  imports: [CommonModule, DragDropModule, ReactiveFormsModule],
  templateUrl: './board-page.component.html',
  styleUrl: './board-page.component.scss',
})
export class BoardPageComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly projectService = inject(ProjectService);
  private readonly taskService = inject(TaskService);
  private readonly userService = inject(UserService);
  private readonly authService = inject(AuthService);

  readonly loading = signal(true);
  readonly createModalOpen = signal(false);
  readonly creatingTask = signal(false);
  readonly storyQualityError = signal<string | null>(null);
  readonly taskDetailsOpen = signal(false);
  readonly selectedTask = signal<Task | null>(null);

  readonly statuses: TaskStatus[] = ['Backlog', 'In Progress', 'Review', 'Done'];
  readonly dropListIds = this.statuses.map((status) => this.getDropListId(status));

  projectId = 0;
  project: Project | null = null;
  users: User[] = [];
  columns: BoardColumn[] = this.statuses.map((status) => ({ status, tasks: [] }));

  private socket: WebSocket | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;

  readonly createTaskForm = this.formBuilder.group({
    title: ['', [Validators.required, Validators.minLength(2)]],
    description: [''],
    story_role: [''],
    story_action: [''],
    story_value: [''],
    acceptance_criteria: [''],
    priority: ['Medium' as TaskPriority, Validators.required],
    status: ['Backlog' as TaskStatus, Validators.required],
    assignee_id: [null as number | null],
  });

  ngOnInit(): void {
    this.createTaskForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.storyQualityError()) {
        this.storyQualityError.set(null);
      }
    });

    this.projectId = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.projectId) {
      return;
    }
    this.loadBoard();
  }

  ngOnDestroy(): void {
    this.closeSocket();
  }

  get currentUserRole(): User['role'] | undefined {
    return this.authService.user()?.role;
  }

  get canManageTasks(): boolean {
    const role = this.currentUserRole;
    return role === 'admin' || role === 'manager';
  }

  get totalTaskCount(): number {
    return this.columns.reduce((sum, column) => sum + column.tasks.length, 0);
  }

  getDropListId(status: TaskStatus): string {
    return `column-${status.toLowerCase().replace(/\s+/g, '-')}`;
  }

  drop(event: CdkDragDrop<Task[]>, targetStatus: TaskStatus): void {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
      return;
    }

    transferArrayItem(event.previousContainer.data, event.container.data, event.previousIndex, event.currentIndex);
    const movedTask = event.container.data[event.currentIndex];
    movedTask.status = targetStatus;

    this.taskService.moveTask(this.projectId, movedTask.id, targetStatus).subscribe({
      error: () => this.loadTasksOnly(),
    });
  }

  openCreateModal(defaultStatus: TaskStatus = 'Backlog'): void {
    this.createTaskForm.reset({
      title: '',
      description: '',
      story_role: '',
      story_action: '',
      story_value: '',
      acceptance_criteria: '',
      priority: 'Medium',
      status: defaultStatus,
      assignee_id: null,
    });
    this.storyQualityError.set(null);
    this.createModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.createModalOpen.set(false);
  }

  createTask(): void {
    if (this.createTaskForm.invalid || this.creatingTask()) {
      this.createTaskForm.markAllAsTouched();
      return;
    }

    this.storyQualityError.set(null);
    const payload = this.createTaskForm.getRawValue();
    if (this.hasUserStoryDraft(payload) && !this.isUserStoryComplete(payload)) {
      this.storyQualityError.set('Complete role, action, and value to create a valid user story.');
      return;
    }

    const mergedDescription = this.buildTaskDescription(payload);
    this.creatingTask.set(true);
    this.taskService
      .createTask(this.projectId, {
        title: payload.title ?? '',
        description: mergedDescription,
        priority: (payload.priority ?? 'Medium') as TaskPriority,
        status: (payload.status ?? 'Backlog') as TaskStatus,
        assignee_id: payload.assignee_id,
      })
      .subscribe({
        next: () => {
          this.creatingTask.set(false);
          this.createModalOpen.set(false);
          this.loadTasksOnly();
        },
        error: () => {
          this.creatingTask.set(false);
        },
      });
  }

  userStoryPreview(): string {
    const payload = this.createTaskForm.getRawValue();
    const role = this.normalize(payload.story_role);
    const action = this.normalize(payload.story_action);
    const value = this.normalize(payload.story_value);
    return `As a ${role ?? '[role]'}, I want to ${action ?? '[action]'}, so that ${value ?? '[value]'}.`;
  }

  storyDraftStarted(): boolean {
    return this.hasUserStoryDraft(this.createTaskForm.getRawValue());
  }

  storyTemplateComplete(): boolean {
    return this.isUserStoryComplete(this.createTaskForm.getRawValue());
  }

  acceptanceCriteriaItems(): string[] {
    const payload = this.createTaskForm.getRawValue();
    return this.parseAcceptanceCriteria(payload.acceptance_criteria);
  }

  openTaskDetails(task: Task): void {
    this.selectedTask.set(task);
    this.taskDetailsOpen.set(true);
  }

  closeTaskDetails(): void {
    this.taskDetailsOpen.set(false);
    this.selectedTask.set(null);
  }

  taskPreview(task: Task): string {
    const details = this.parseTaskDescription(task.description);
    const source = details.summary ?? details.userStory;
    if (!source) {
      return 'No details provided.';
    }

    const compact = source.replace(/\s+/g, ' ').trim();
    return compact.length > 120 ? `${compact.slice(0, 117)}...` : compact;
  }

  selectedTaskDetails(): TaskDetails {
    return this.parseTaskDescription(this.selectedTask()?.description ?? null);
  }

  updateAssignee(task: Task, value: string): void {
    const nextAssigneeId = value ? Number(value) : null;
    this.taskService.updateTask(this.projectId, task.id, { assignee_id: nextAssigneeId }).subscribe({
      next: () => this.loadTasksOnly(),
      error: () => this.loadTasksOnly(),
    });
  }

  deleteTask(task: Task): void {
    if (!this.canManageTasks) {
      return;
    }

    this.taskService.deleteTask(this.projectId, task.id).subscribe({
      next: () => this.loadTasksOnly(),
      error: () => this.loadTasksOnly(),
    });
  }

  priorityClass(priority: TaskPriority): string {
    return `priority-${priority.toLowerCase()}`;
  }

  initials(name: string | undefined): string {
    if (!name) {
      return 'NA';
    }

    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  private loadBoard(): void {
    this.loading.set(true);
    forkJoin({
      project: this.projectService.getProject(this.projectId),
      users: this.userService.listUsers(),
      tasks: this.taskService.listTasks(this.projectId),
    }).subscribe({
      next: ({ project, users, tasks }) => {
        this.project = project;
        this.users = users;
        this.rebuildColumns(tasks);
        this.loading.set(false);
        this.connectSocket();
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }

  private loadTasksOnly(): void {
    this.taskService.listTasks(this.projectId).subscribe({
      next: (tasks) => this.rebuildColumns(tasks),
    });
  }

  private rebuildColumns(tasks: Task[]): void {
    this.columns = this.statuses.map((status) => ({
      status,
      tasks: tasks.filter((task) => task.status === status),
    }));
  }

  private connectSocket(): void {
    if (this.socket || !this.authService.getToken()) {
      return;
    }

    const token = this.authService.getToken();
    if (!token) {
      return;
    }

    this.socket = new WebSocket(`${environment.wsBaseUrl}/projects/${this.projectId}?token=${token}`);

    this.socket.onmessage = () => {
      this.loadTasksOnly();
    };

    this.socket.onopen = () => {
      this.heartbeat = setInterval(() => {
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
          this.socket.send('ping');
        }
      }, 20000);
    };

    this.socket.onclose = () => {
      this.closeSocket();
    };
  }

  private closeSocket(): void {
    if (this.heartbeat) {
      clearInterval(this.heartbeat);
      this.heartbeat = null;
    }

    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }

  private buildTaskDescription(payload: ReturnType<BoardPageComponent['createTaskForm']['getRawValue']>): string | null {
    const parts: string[] = [];
    const freeText = this.normalize(payload.description);
    if (freeText) {
      parts.push(freeText);
    }

    const role = this.normalize(payload.story_role);
    const action = this.normalize(payload.story_action);
    const value = this.normalize(payload.story_value);
    if (role && action && value) {
      parts.push(`User Story:\nAs a ${role}, I want to ${action}, so that ${value}.`);
    }

    const criteriaItems = this.parseAcceptanceCriteria(payload.acceptance_criteria);
    if (criteriaItems.length) {
      const numberedItems = criteriaItems.map((item, index) => `${index + 1}. ${item}`).join('\n');
      parts.push(`Acceptance Criteria:\n${numberedItems}`);
    }

    if (!parts.length) {
      return null;
    }

    return parts.join('\n\n');
  }

  private hasUserStoryDraft(payload: ReturnType<BoardPageComponent['createTaskForm']['getRawValue']>): boolean {
    return Boolean(
      this.normalize(payload.story_role) || this.normalize(payload.story_action) || this.normalize(payload.story_value),
    );
  }

  private isUserStoryComplete(payload: ReturnType<BoardPageComponent['createTaskForm']['getRawValue']>): boolean {
    return Boolean(
      this.normalize(payload.story_role) && this.normalize(payload.story_action) && this.normalize(payload.story_value),
    );
  }

  private parseAcceptanceCriteria(value: string | null | undefined): string[] {
    return (value ?? '')
      .split('\n')
      .map((line) => line.trim().replace(/^[-*\d.\s]+/, '').trim())
      .filter(Boolean);
  }

  private normalize(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private parseTaskDescription(description: string | null): TaskDetails {
    const normalized = (description ?? '').replace(/\r\n/g, '\n').trim();
    if (!normalized) {
      return {
        summary: null,
        userStory: null,
        acceptanceCriteria: [],
      };
    }

    const userStoryLabel = 'User Story:';
    const criteriaLabel = 'Acceptance Criteria:';
    const userStoryStart = normalized.indexOf(userStoryLabel);
    const criteriaStart = normalized.indexOf(criteriaLabel);

    const sectionBoundaries = [userStoryStart, criteriaStart].filter((index) => index >= 0);
    const firstSectionStart = sectionBoundaries.length ? Math.min(...sectionBoundaries) : -1;

    const summary = this.normalize(firstSectionStart >= 0 ? normalized.slice(0, firstSectionStart) : normalized);

    let userStory: string | null = null;
    if (userStoryStart >= 0) {
      const userStoryContentStart = userStoryStart + userStoryLabel.length;
      const userStoryEnd = criteriaStart > userStoryStart ? criteriaStart : normalized.length;
      userStory = this.normalize(normalized.slice(userStoryContentStart, userStoryEnd));
    }

    let acceptanceCriteria: string[] = [];
    if (criteriaStart >= 0) {
      const criteriaContent = normalized.slice(criteriaStart + criteriaLabel.length);
      acceptanceCriteria = this.parseAcceptanceCriteria(criteriaContent);
    }

    return {
      summary,
      userStory,
      acceptanceCriteria,
    };
  }
}
