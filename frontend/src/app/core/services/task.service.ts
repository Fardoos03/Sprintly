import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Task, TaskCreatePayload, TaskStatus, TaskUpdatePayload } from '../models/app.models';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly http = inject(HttpClient);

  listTasks(projectId: number): Observable<Task[]> {
    return this.http.get<Task[]>(`${environment.apiBaseUrl}/projects/${projectId}/tasks`);
  }

  createTask(projectId: number, payload: TaskCreatePayload): Observable<Task> {
    return this.http.post<Task>(`${environment.apiBaseUrl}/projects/${projectId}/tasks`, payload);
  }

  updateTask(projectId: number, taskId: number, payload: TaskUpdatePayload): Observable<Task> {
    return this.http.put<Task>(`${environment.apiBaseUrl}/projects/${projectId}/tasks/${taskId}`, payload);
  }

  moveTask(projectId: number, taskId: number, status: TaskStatus): Observable<Task> {
    return this.http.patch<Task>(`${environment.apiBaseUrl}/projects/${projectId}/tasks/${taskId}/move`, { status });
  }

  deleteTask(projectId: number, taskId: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiBaseUrl}/projects/${projectId}/tasks/${taskId}`);
  }
}
