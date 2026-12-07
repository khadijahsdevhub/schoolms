import { readPagedList } from '../../../../core/services/read-paged-list';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { apiConfig } from '../../../../core/config/api.config';
import { TeacherOverviewQuery, TeacherOverviewResponse } from '../models/teacher-overview.model';

import { map, timeout } from 'rxjs';

export interface TeacherSummary {
  id: number;
  firstName: string;
  lastName: string;
  departmentId: number;
  isActive: boolean;
}

export interface TeacherProfile extends TeacherSummary {
  email: string;
  departmentName: string;
}

export type TeacherSort = 'firstName' | 'departmentName' | 'email' | 'isActive';

interface TeacherPage {
  teachers: TeacherProfile[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class TeacherService {
  private readonly url = `${apiConfig.baseUrl}/Teachers`;

  constructor(private readonly http: HttpClient) {}

  overview(filters: TeacherOverviewQuery) {
    return this.http.get<TeacherOverviewResponse>(`${this.url}/overview`, { params: { ...filters } }).pipe(timeout(15000));
  }

  page(page: number, sortBy: TeacherSort, sortDescending: boolean, departmentId?: number, isActive?: boolean) {
    const url = departmentId ? `${this.url}/department/${departmentId}` : this.url;
    return this.http.get<TeacherPage>(url, {
      params: { page, pageSize: 10, sortBy, sortDescending, ...(departmentId && isActive !== undefined ? { isActive } : {}) },
    }).pipe(timeout(15000));
  }

  getById(id: number) {
    return this.http.get<TeacherProfile>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  updateDepartment(id: number, departmentId: number) {
    return this.http.put<TeacherProfile>(`${this.url}/${id}`, { departmentId }).pipe(timeout(15000));
  }

  setActive(id: number, active: boolean) {
    return this.http.patch<TeacherProfile>(`${this.url}/${id}/${active ? 'reactivate' : 'deactivate'}`, null).pipe(timeout(15000));
  }

  list() {
    return readPagedList<TeacherProfile>(this.http, this.url, 'teachers');
  }

  activeByDepartment(departmentId: number) {
    return readPagedList<TeacherSummary>(this.http, `${this.url}/department/${departmentId}`, 'teachers', { isActive: 'true' });
  }

  activeCount() {
    return this.list()
      .pipe(map((teachers) => teachers.filter((teacher) => teacher.isActive).length));
  }
}
