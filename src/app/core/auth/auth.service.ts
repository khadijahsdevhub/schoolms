
import {
  Injectable,
  signal,
  computed
} from '@angular/core';

import { HttpClient } from '@angular/common/http';

import { catchError, map, Observable, of, tap } from 'rxjs';


import {
  LoginRequest,
  LoginResponse,
  CurrentUser
} from './auth.model';

import { apiConfig } from '../config/api.config';
import { UserRole } from './user-role';




@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly storageKey = 'schoolms_access_token';

  private readonly tokenSignal = signal<string | null>(
    sessionStorage.getItem(this.storageKey)
  );

  private readonly currentUserSignal =
    signal<CurrentUser | null>(null);

  readonly isAuthenticated = computed(
    () => !!this.tokenSignal()
  );

  readonly currentUser = this.currentUserSignal.asReadonly();

  readonly displayName = computed(() => {
    const user = this.currentUser();
    const fullName = [user?.firstName?.trim(), user?.lastName?.trim()].filter(Boolean).join(' ');
    if (fullName) return fullName;

    const username = user?.username?.trim();
    return username && !username.includes('@') ? username : null;
  });

  constructor(
    private readonly http: HttpClient
  ) {}

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(
      `${apiConfig.baseUrl}/Auth/login`,
      request
    );
  }

  setSession(token: string): void {
    sessionStorage.setItem(this.storageKey, token);
    this.tokenSignal.set(token);
  }

  getToken(): string | null {
    return this.tokenSignal();
  }

  getCurrentUser(): Observable<CurrentUser> {
    return this.http.get<CurrentUser>(
      `${apiConfig.baseUrl}/Auth/me`
    );
  }

  setCurrentUser(user: CurrentUser): void {
    this.currentUserSignal.set(user);
  }

  getDashboardRoute(role: string | null): string | null {
    switch (role) {
      case UserRole.SchoolAdmin:
        return '/admin';

      case UserRole.Teacher:
        return '/teacher';

      case UserRole.Student:
        return '/student';

      default:
        return null;
    }
  }


restoreSession(): Observable<CurrentUser | null> {
  const token = this.getToken();

  if (!token) {
    return of(null);
  }

  return this.getCurrentUser().pipe(
    map(user => {
      if (!user.isAuthenticated) {
        this.logout();
        return null;
      }

      this.setCurrentUser(user);
      return user;
    }),
    catchError(() => {
      this.logout();
      return of(null);
    })
  );
}


  logout(): void {
    sessionStorage.removeItem(this.storageKey);
    this.tokenSignal.set(null);
    this.currentUserSignal.set(null);
  }
}
