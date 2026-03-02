import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { Project } from '../core/models/app.models';
import { AuthService } from '../core/services/auth.service';
import { ProjectService } from '../core/services/project.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly projectService = inject(ProjectService);
  private readonly router = inject(Router);

  readonly isCollapsed = signal(false);
  readonly loadingProjects = signal(true);

  projects: Project[] = [];

  get user() {
    return this.authService.user();
  }

  ngOnInit(): void {
    this.fetchProjects();
  }

  toggleSidebar(): void {
    this.isCollapsed.update((value) => !value);
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  goToProject(projectId: number): void {
    this.router.navigate(['/projects', projectId, 'board']);
  }

  userInitials(name: string | undefined): string {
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

  private fetchProjects(): void {
    this.loadingProjects.set(true);
    this.projectService.listProjects().subscribe({
      next: (projects) => {
        this.projects = projects;
        this.loadingProjects.set(false);
      },
      error: () => {
        this.projects = [];
        this.loadingProjects.set(false);
      },
    });
  }
}
