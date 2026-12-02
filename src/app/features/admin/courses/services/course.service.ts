import { CourseCurriculumPlacement } from '../../programmes/models/curriculum.model';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { apiConfig } from '../../../../core/config/api.config';

import { map, timeout } from 'rxjs';
import { readPagedList } from '../../../../core/services/read-paged-list';

export interface Course {
  id: number;
  name: string;
  code: string;
  creditUnits: number;
  departmentId: number;
}

export interface CourseRecord extends Course { departmentName: string; }

export interface CourseDetailsResponse extends CourseRecord {
  facultyId: number;
  facultyName: string;
}
export type CourseFields = Omit<Course, 'id'>;
export interface CourseQuery {
  page: number;
  pageSize: number;
  sortBy: keyof CourseRecord;
  sortDescending: boolean;
  departmentId?: number;
  departmentIds?: readonly number[];
}
export interface CoursePage {
  courses: CourseRecord[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface CourseOverviewScope {
  facultyId?: number;
  departmentId?: number;
  semesterId?: number;
}

export interface CourseOverviewResponse {
  scope: { facultyId: number | null; departmentId: number | null; semesterId: number | null };
  totals: { courseCount: number; departmentCount: number; totalCreditUnits: number; offeredCourseCount: number | null };
  byDepartment: { departmentId: number; departmentName: string; courseCount: number }[];
  byCreditUnits: { creditUnits: number; courseCount: number }[];
}

@Injectable({ providedIn: 'root' })
export class CourseService {
  private readonly url = `${apiConfig.baseUrl}/Courses`;

  constructor(private readonly http: HttpClient) {}

  private list() {
    return readPagedList<Course>(this.http, this.url, 'courses');
  }

  listByDepartment(departmentId: number) {
    return readPagedList<Course>(this.http, this.url, 'courses', { departmentId: String(departmentId) });
  }

  pageByDepartment(departmentId: number, page: number, pageSize: number) {
    return this.http.get<{ courses: Course[]; page: number; pageSize: number; totalCount: number; totalPages: number }>(
      this.url, { params: { departmentId, page, pageSize } },
    ).pipe(timeout(15000));
  }

  overview(scope: CourseOverviewScope) {
    return this.http.get<CourseOverviewResponse>(`${this.url}/overview`, {
      params: { ...scope },
    }).pipe(timeout(15000));
  }

  page({ departmentId, departmentIds, ...query }: CourseQuery, facultyId?: number, searchTerm = '') {
    const ids = [...new Set(departmentIds ?? (departmentId === undefined ? [] : [departmentId]))];
    return this.http.get<CoursePage>(this.url, {
      params: {
        ...query,
        ...(ids.length > 1 ? { departmentIds: ids } : ids.length === 1 ? { departmentId: ids[0] } : {}),
        ...(facultyId === undefined ? {} : { facultyId }),
        ...(searchTerm.trim() ? { searchTerm: searchTerm.trim() } : {}),
      },
    }).pipe(timeout(15000));
  }

  directoryRecords({ departmentId, sortBy, sortDescending }: CourseQuery) {
    const params: Record<string, string> = { sortBy, sortDescending: String(sortDescending) };
    if (departmentId !== undefined) params['departmentId'] = String(departmentId);
    return readPagedList<CourseRecord>(this.http, this.url, 'courses', params);
  }

  create(fields: CourseFields) {
    return this.http.post<CourseRecord>(this.url, fields).pipe(timeout(15000));
  }

  update(id: number, fields: CourseFields) {
    return this.http.put<CourseRecord>(`${this.url}/${id}`, fields).pipe(timeout(15000));
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  getById(id: number) {
    return this.http.get<CourseDetailsResponse>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  curriculumPlacements(id: number) {
    return this.http.get<{ courseId: number; placements: CourseCurriculumPlacement[] }>(
      `${this.url}/${id}/curriculum-placements`,
    ).pipe(timeout(15000));
  }

  countsByDepartment() {
    return this.list().pipe(
      map(courses => {
        const counts = new Map<number, number>();
        for (const { departmentId } of courses) {
          counts.set(departmentId, (counts.get(departmentId) ?? 0) + 1);
        }
        return counts;
      }),
    );
  }

  count() {
    return this.http.get<{ totalCount: number }>(this.url, { params: { pageSize: 1 } }).pipe(map(page => page.totalCount));
  }
}
