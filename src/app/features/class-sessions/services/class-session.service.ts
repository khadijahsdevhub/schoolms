import { readPagedList } from '../../../core/services/read-paged-list';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { apiConfig } from '../../../core/config/api.config';

import { map, timeout } from 'rxjs';

export interface ClassSession {
  id: number;
  topic: string;
  description: string;
  startTime: string;
  endTime: string;
  courseOfferingId: number;
  courseName: string;
  teacherName: string;
  semesterName: string;
}

interface ClassSessionPage {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  classSessions: ClassSession[];
}

export type ClassSessionFields = Pick<ClassSession, 'courseOfferingId' | 'topic' | 'description' | 'startTime' | 'endTime'>;
export type ClassSessionSort = 'topic' | 'courseName' | 'startTime';

@Injectable({ providedIn: 'root' })
export class ClassSessionService {
  private readonly url = `${apiConfig.baseUrl}/ClassSessions`;

  constructor(private readonly http: HttpClient) {}

  pageForOffering(courseOfferingId: number, page: number, pageSize: number) {
    return this.page({ courseOfferingId, page, pageSize, sortBy: 'startTime', sortDescending: false });
  }

  page(query: { page: number; pageSize: number; sortBy: ClassSessionSort; sortDescending: boolean;
    courseOfferingId?: number; from?: string; to?: string }) {
    return this.http.get<ClassSessionPage>(this.url, {
      params: { ...query },
    }).pipe(timeout(15000));
  }

  getById(id: number) {
    return this.http.get<ClassSession>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  save(fields: ClassSessionFields, id?: number) {
    return (id === undefined ? this.http.post<ClassSession>(this.url, fields) :
      this.http.put<ClassSession>(`${this.url}/${id}`, fields)).pipe(timeout(15000));
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  countForOffering(courseOfferingId: number) {
    return this.http.get<{ totalCount: number }>(this.url, {
      params: { courseOfferingId, page: 1, pageSize: 1 },
    }).pipe(timeout(15000), map(page => page.totalCount));
  }

  upcoming() {
    return readPagedList<{ topic: string; startTime: string; endTime: string }>(this.http, this.url, 'classSessions', { from: new Date().toISOString() })
      .pipe(
        map((sessions) =>
          sessions.map((session) => ({
            title: session.topic,
            start: session.startTime,
            end: session.endTime,
          })),
        ),
      );
  }
}
