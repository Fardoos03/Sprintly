import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, switchMap, tap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthToken, User } from '../models/app.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokenKey = 'sprintly_token';
  private readonly userSignal = signal<User | null>(null);
  private readonly tokenSignal = signal<string | null>(localStorage.getItem(this.tokenKey));

  readonly user = computed(() => this.userSignal());
  readonly token = computed(() => this.tokenSignal());
  readonly isAuthenticated = computed(() => Boolean(this.tokenSignal()));

  constructor() {
    if (this.tokenSignal()) {
      this.loadProfile().subscribe();
    }
  }

  login(email: string, password: string): Observable<User> {
    return this.http
      .post<AuthToken>(`${environment.apiBaseUrl}/auth/login`, { email, password })
      .pipe(
        tap((response) => this.setToken(response.access_token)),
        switchMap(() => this.loadProfile()),
      );
  }

  register(fullName: string, email: string, password: string, role: User['role']): Observable<User> {
    return this.http
      .post<User>(`${environment.apiBaseUrl}/auth/register`, {
        full_name: fullName,
        email,
        password,
        role,
      })
      .pipe(
        switchMap(() => this.login(email, password)),
      );
  }

  loadProfile(): Observable<User> {
    return this.http.get<User>(`${environment.apiBaseUrl}/auth/me`).pipe(
      tap((user) => this.userSignal.set(user)),
      catchError((error) => {
        this.logout();
        return throwError(() => error);
      }),
    );
  }

  initialize(): Observable<User | null> {
    if (!this.tokenSignal()) {
      return of(null);
    }
    return this.loadProfile().pipe(
      map((user) => user),
      catchError(() => of(null)),
    );
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    this.tokenSignal.set(null);
    this.userSignal.set(null);
  }

  getToken(): string | null {
    return this.tokenSignal();
  }

  private setToken(token: string): void {
    localStorage.setItem(this.tokenKey, token);
    this.tokenSignal.set(token);
  }
}
