import { StudentDetailsResponse, StudentProfileFields, StudentRegistration } from '../models/student.model';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { apiConfig } from '../../../../core/config/api.config';
import { StudentOverviewQuery, StudentOverviewResponse } from '../models/student-overview.model';

import { map, timeout } from 'rxjs';
import { readPagedList } from '../../../../core/services/read-paged-list';
import { StudentAttendancePage, StudentEnrollment, StudentEnrollmentsPage, StudentTermFilters } from '../models/student-academic-record.model';

export type StudentSort = 'firstName' | 'lastName' | 'matricNumber' | 'level';

export interface StudentFilters {
  searchTerm?: string;
  programmeId?: number;
  level?: number;
  admissionYear?: number;
  isActive?: boolean;
}

interface StudentPage {
  students: StudentDetailsResponse[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class StudentService {
  private readonly url = `${apiConfig.baseUrl}/Students`;

  constructor(private readonly http: HttpClient) {}

  overview(filters: StudentOverviewQuery) {
    return this.http.get<StudentOverviewResponse>(`${this.url}/overview`, { params: { ...filters } }).pipe(timeout(15000));
  }

  page(page: number, pageSize: number, sortBy: StudentSort, sortDescending: boolean, filters: StudentFilters = {}) {
    const { searchTerm, programmeId, level, admissionYear, isActive } = filters;
    return this.http.get<StudentPage>(this.url, { params: {
      page, pageSize, sortBy, sortDescending,
      ...(searchTerm?.trim() ? { searchTerm: searchTerm.trim() } : {}),
      ...(programmeId === undefined ? {} : { programmeId }),
      ...(level === undefined ? {} : { level }),
      ...(admissionYear === undefined ? {} : { admissionYear }),
      ...(isActive === undefined ? {} : { isActive }),
    } }).pipe(timeout(15000));
  }

  register(fields: StudentRegistration) {
    return this.http.post<StudentDetailsResponse>(`${this.url}/register`, fields).pipe(timeout(15000));
  }

  updateProfile(id: number, fields: StudentProfileFields) {
    return this.http.put<StudentDetailsResponse>(`${this.url}/${id}/profile`, fields).pipe(timeout(15000));
  }

  setActive(id: number, active: boolean) {
    return this.http.patch<StudentDetailsResponse>(`${this.url}/${id}/${active ? 'reactivate' : 'deactivate'}`, null)
      .pipe(timeout(15000));
  }

  getById(id: number) {
    return this.http.get<StudentDetailsResponse>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  enrollments(id: number, page: number, pageSize: number, filters: StudentTermFilters) {
    return this.http.get<StudentEnrollmentsPage>(`${this.url}/${id}/enrollments`, {
      params: { page, pageSize, ...filters },
    }).pipe(timeout(15000));
  }

  attendance(id: number, page: number, pageSize: number, filters: StudentTermFilters & { courseId?: number }) {
    return this.http.get<StudentAttendancePage>(`${this.url}/${id}/attendance`, {
      params: { page, pageSize, ...filters },
    }).pipe(timeout(15000));
  }

  enrollmentCourses(id: number, filters: StudentTermFilters) {
    return readPagedList<StudentEnrollment>(this.http, `${this.url}/${id}/enrollments`, 'enrollments', {
      ...(filters.academicSessionId ? { academicSessionId: String(filters.academicSessionId) } : {}),
      ...(filters.semesterId ? { semesterId: String(filters.semesterId) } : {}),
    }).pipe(map(rows => Array.from(new Map(rows.map(row =>
      [row.courseId, { id: row.courseId, label: `${row.courseCode} · ${row.courseName}` }],
    )).values()).sort((a, b) => a.label.localeCompare(b.label))));
  }

  create(fields: { userId: number; programmeId: number; admissionYear: number; level: number }) {
    return this.http.post<{ id: number }>(this.url, fields).pipe(timeout(15000));
  }

  count() {
    return this.http
      .get<{ totalCount: number }>(this.url, { params: { pageSize: 1 } })
      .pipe(map((page) => page.totalCount));
  }
}
