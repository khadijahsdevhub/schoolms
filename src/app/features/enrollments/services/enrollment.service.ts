import { readPagedList } from '../../../core/services/read-paged-list';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { apiConfig } from '../../../core/config/api.config';

import { map, timeout } from 'rxjs';
import { EnrollmentOverviewResponse, EnrollmentQuery } from '../models/enrollment.model';

export interface OfferingEnrollment {
  id: number;
  studentId: number;
  studentName?: string;
  matricNumber: string;
  enrollmentDate: string;
  status: string;
}

export interface Enrollment extends OfferingEnrollment {
  courseOfferingId: number;
  courseCode: string;
  courseName: string;
  semesterId: number;
  semesterName: string;
  academicSessionName: string;
}

interface OfferingEnrollmentPage {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  enrollments: Enrollment[];
}

@Injectable({ providedIn: 'root' })
export class EnrollmentService {
  private readonly url = `${apiConfig.baseUrl}/Enrollments`;

  constructor(private readonly http: HttpClient) {}

  pageForOffering(courseOfferingId: number, page: number, pageSize: number) {
    return this.page({ courseOfferingId, page, pageSize });
  }

  page(query: EnrollmentQuery) {
    return this.http.get<OfferingEnrollmentPage>(this.url, {
      params: { ...query },
    }).pipe(timeout(15000));
  }

  overview(semesterId: number) {
    return this.http.get<EnrollmentOverviewResponse>(`${this.url}/overview`, { params: { semesterId } }).pipe(timeout(15000));
  }

  getById(id: number) {
    return this.http.get<Enrollment>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  count() {
    return this.http.get<{ totalCount: number }>(this.url, { params: { pageSize: 1 } }).pipe(map(page => page.totalCount));
  }

  myActiveCount() {
    return readPagedList<{ status: string }>(this.http, this.url + '/mine', 'enrollments')
      .pipe(
        map(
          (enrollments) =>
            enrollments.filter((enrollment) => enrollment.status === 'Enrolled').length,
        ),
      );
  }
}
