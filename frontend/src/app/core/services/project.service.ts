import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Project } from '../models/app.models';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);

  listProjects(): Observable<Project[]> {
    return this.http.get<Project[]>(`${environment.apiBaseUrl}/projects`);
  }

  getProject(projectId: number): Observable<Project> {
    return this.http.get<Project>(`${environment.apiBaseUrl}/projects/${projectId}`);
  }

  createProject(name: string, description: string): Observable<Project> {
    return this.http.post<Project>(`${environment.apiBaseUrl}/projects`, { name, description });
  }
}
