import { readPagedList } from '../../../../core/services/read-paged-list';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { apiConfig } from '../../../../core/config/api.config';

import { map, timeout } from 'rxjs';

export interface TeacherSummary {
  id: number;
  firstName: string;
  lastName: string;
  departmentId: number;
  isActive: boolean;
}

interface TeacherProfile extends TeacherSummary {
  email: string;
  departmentName: string;
}

@Injectable({ providedIn: 'root' })
export class TeacherService {
  private readonly url = `${apiConfig.baseUrl}/Teachers`;

  constructor(private readonly http: HttpClient) {}

  getById(id: number) {
    return this.http.get<TeacherProfile>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  list() {
    return readPagedList<TeacherSummary>(this.http, this.url, 'teachers');
  }

  activeByDepartment(departmentId: number) {
    return readPagedList<TeacherSummary>(this.http, `${this.url}/department/${departmentId}`, 'teachers', { isActive: 'true' });
  }

  activeCount() {
    return this.list()
      .pipe(map((teachers) => teachers.filter((teacher) => teacher.isActive).length));
  }
}
