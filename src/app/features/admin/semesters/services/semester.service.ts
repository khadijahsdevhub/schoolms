import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { timeout } from 'rxjs';

import { apiConfig } from '../../../../core/config/api.config';
import { readPagedList } from '../../../../core/services/read-paged-list';

export interface SemesterSummary {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  academicSessionId: number;
  academicSessionName: string;
  semesterPosition?: number | null;
}

export interface SemesterDetails extends SemesterSummary {
  enrollmentStartDate: string;
  enrollmentEndDate: string;
}

export type SemesterCreateFields = Pick<SemesterDetails,
  'name' | 'academicSessionId' | 'startDate' | 'endDate' | 'enrollmentStartDate' | 'enrollmentEndDate'> & {
  semesterPosition: 1 | 2 | null;
};

export type SemesterSort = 'name' | 'startDate' | 'enrollmentStartDate';
interface SemesterPage {
  semesters: SemesterDetails[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class SemesterService {
  constructor(private readonly http: HttpClient) {}

  create(fields: SemesterCreateFields) {
    return this.http.post<SemesterDetails>(`${apiConfig.baseUrl}/Semesters`, fields).pipe(timeout(15000));
  }

  update(id: number, fields: SemesterCreateFields) {
    return this.http.put<SemesterDetails>(`${apiConfig.baseUrl}/Semesters/${id}`, fields).pipe(timeout(15000));
  }

  delete(id: number) {
    return this.http.delete<void>(`${apiConfig.baseUrl}/Semesters/${id}`).pipe(timeout(15000));
  }

  page(page: number, pageSize: number, academicSessionId?: number, sortBy: SemesterSort = 'startDate', sortDescending = true) {
    return this.http.get<SemesterPage>(`${apiConfig.baseUrl}/Semesters`, {
      params: { page, pageSize, sortBy, sortDescending, ...(academicSessionId ? { academicSessionId } : {}) },
    }).pipe(timeout(15000));
  }

  getById(id: number) {
    return this.http.get<SemesterDetails>(`${apiConfig.baseUrl}/Semesters/${id}`).pipe(timeout(15000));
  }

  list(academicSessionId?: number) {
    return readPagedList<SemesterDetails>(this.http, `${apiConfig.baseUrl}/Semesters`, 'semesters', {
      sortBy: 'startDate', sortDescending: 'true',
      ...(academicSessionId ? { academicSessionId: String(academicSessionId) } : {}),
    });
  }
}
