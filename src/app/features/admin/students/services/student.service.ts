import { StudentDetailsResponse } from '../models/student.model';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { apiConfig } from '../../../../core/config/api.config';

import { map, timeout } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class StudentService {
  private readonly url = `${apiConfig.baseUrl}/Students`;

  constructor(private readonly http: HttpClient) {}

  getById(id: number) {
    return this.http.get<StudentDetailsResponse>(`${this.url}/${id}`).pipe(timeout(15000));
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
