import { BehaviorSubject, catchError, map, Observable, of, shareReplay, switchMap, tap, timeout } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { apiConfig } from '../../../../core/config/api.config';
import { AcademicSession } from '../models/academic-session.model';
import { readPagedList } from '../../../../core/services/read-paged-list';

export type AcademicSessionSort = 'name' | 'startDate' | 'endDate';
export type AcademicSessionFields = Omit<AcademicSession, 'id'>;

interface AcademicSessionPage {
  academicSessions: AcademicSession[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class AcademicSessionService {
  private readonly url = `${apiConfig.baseUrl}/AcademicSessions`;

  private cachedToken?: string | null;
  private latestSession?: Observable<AcademicSession | null>;
  private latestRefresh?: BehaviorSubject<void>;
  private latestFailed = false;

  constructor(private readonly http: HttpClient, private readonly auth: AuthService) {}

  page(page: number, pageSize: number, sortBy: AcademicSessionSort, sortDescending: boolean) {
    return this.http.get<AcademicSessionPage>(this.url, {
      params: { page, pageSize, sortBy, sortDescending },
    }).pipe(timeout(15000));
  }

  getById(id: number) {
    return this.http.get<AcademicSession>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  create(fields: AcademicSessionFields) {
    return this.http.post<AcademicSession>(this.url, fields).pipe(timeout(15000), tap(() => this.refreshLatest()));
  }

  update(id: number, fields: AcademicSessionFields) {
    return this.http.put<AcademicSession>(`${this.url}/${id}`, fields).pipe(timeout(15000), tap(() => this.refreshLatest()));
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`).pipe(timeout(15000), tap(() => this.refreshLatest()));
  }

  private refreshLatest(): void {
    if (this.cachedToken === this.auth.getToken()) {
      this.latestFailed = false;
      this.latestRefresh?.next();
    }
  }

  list() {
    return readPagedList<AcademicSession>(this.http, this.url, 'academicSessions', {
      sortBy: 'startDate', sortDescending: 'true',
    });
  }

  latest() {
    const token = this.auth.getToken();
    if (!this.latestSession || token !== this.cachedToken) {
      this.cachedToken = token;
      this.latestFailed = false;
      const refresh = new BehaviorSubject<void>(undefined);
      this.latestRefresh = refresh;
      this.latestSession = refresh.pipe(
        switchMap(() => this.http.get<{ academicSessions: AcademicSession[] }>(this.url, {
          params: { page: 1, pageSize: 1, sortBy: 'startDate', sortDescending: true },
        }).pipe(
          timeout(15000),
          map(page => page.academicSessions[0] ?? null),
          catchError(() => {
            if (this.latestRefresh === refresh) this.latestFailed = true;
            return of(null);
          }),
        )),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    } else if (this.latestFailed) {
      this.refreshLatest();
    }
    return this.latestSession;
  }
}
