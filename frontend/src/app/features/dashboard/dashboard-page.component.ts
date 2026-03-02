import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, map, of, switchMap } from 'rxjs';

import { DashboardProjectStats, Project } from '../../core/models/app.models';
import { ProjectService } from '../../core/services/project.service';
import { TaskService } from '../../core/services/task.service';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
})
export class DashboardPageComponent implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly taskService = inject(TaskService);
  private readonly router = inject(Router);

  readonly loading = signal(true);

  stats: DashboardProjectStats[] = [];
  totalTasks = 0;
  completedTasks = 0;

  ngOnInit(): void {
    this.loadDashboard();
  }

  openBoard(projectId: number): void {
    this.router.navigate(['/projects', projectId, 'board']);
  }

  private loadDashboard(): void {
    this.loading.set(true);

    this.projectService
      .listProjects()
      .pipe(
        switchMap((projects) => this.buildProjectStats(projects)),
      )
      .subscribe({
        next: (stats) => {
          this.stats = stats;
          this.totalTasks = stats.reduce((sum, item) => sum + item.totalTasks, 0);
          this.completedTasks = stats.reduce((sum, item) => sum + item.doneTasks, 0);
          this.loading.set(false);
        },
        error: () => {
          this.stats = [];
          this.totalTasks = 0;
          this.completedTasks = 0;
          this.loading.set(false);
        },
      });
  }

  private buildProjectStats(projects: Project[]) {
    if (!projects.length) {
      return of([] as DashboardProjectStats[]);
    }

    return forkJoin(
      projects.map((project) =>
        this.taskService.listTasks(project.id).pipe(
          map((tasks) => {
            const totalTasks = tasks.length;
            const doneTasks = tasks.filter((task) => task.status === 'Done').length;
            const progress = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
            return {
              project,
              totalTasks,
              doneTasks,
              progress,
            } as DashboardProjectStats;
          }),
        ),
      ),
    );
  }
}
