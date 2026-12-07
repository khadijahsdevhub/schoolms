import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { readPagedList } from '../../../../core/services/read-paged-list';
import { map, timeout } from 'rxjs';
import { apiConfig } from '../../../../core/config/api.config';
import { CourseClassification } from '../../programmes/models/curriculum.model';

export interface OfferingCurriculumScope {
  programmeId: number;
  semesterId: number;
  semesterPosition: number;
  level?: number;
  studyYear?: number;
}

interface OfferingCurriculumCourse {
  courseId: number;
  code: string;
  name: string;
  creditUnits: number;
  departmentId: number;
  departmentName: string;
  classification: CourseClassification;
  offeringId: number | null;
  teacherId: number | null;
  teacherName: string | null;
}

interface OfferingCurriculumResponse {
  isConfigured: boolean;
  courses: OfferingCurriculumCourse[];
}

export interface CourseOffering {
  id: number;
  courseId: number;
  courseName: string;
  courseCode: string;
  departmentId: number;
  departmentName: string;
  activeEnrollmentCount: number;
  teacherId: number;
  teacherName: string;
  semesterId: number;
  semesterName: string;
  semesterStartDate: string;
  academicSessionId: number;
  academicSessionName: string;
}

export type CourseOfferingSort = 'courseName' | 'teacherName' | 'semesterName' | 'semesterStartDate' | 'activeEnrollmentCount';
export type CourseOfferingFields = Pick<CourseOffering, 'courseId' | 'teacherId' | 'semesterId'>;

export interface CourseOfferingScope {
  academicSessionId?: number;
  semesterId?: number;
  departmentId?: number;
}

interface CourseOfferingOverview {
  scope: { [K in keyof Required<CourseOfferingScope>]: number | null };
  totals: {
    offeringCount: number;
    distinctCourseCount: number;
    distinctTeacherCount: number;
    activeEnrollmentCount: number;
  };
  breakdown: { departmentId: number; departmentName: string; offeringCount: number; activeEnrollmentCount: number }[];
}

export interface CourseOfferingQuery extends CourseOfferingScope {
  page: number;
  pageSize: number;
  sortBy: CourseOfferingSort;
  sortDescending: boolean;
  courseId?: number;
  teacherId?: number;
  programmeId?: number;
  searchTerm?: string;
}

interface CourseOfferingPage {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  courseOfferings: CourseOffering[];
}

@Injectable({
  providedIn: 'root',
})
export class CourseOfferingService {
  private readonly url = `${apiConfig.baseUrl}/CourseOfferings`;

  lookup() {
    return readPagedList<CourseOffering>(this.http, this.url, 'courseOfferings', { sortBy: 'courseName' });
  }

  constructor(private readonly http: HttpClient) {}

  getById(id: number) {
    return this.http.get<CourseOffering>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  curriculumSlot(scope: OfferingCurriculumScope) {
    return this.http.get<OfferingCurriculumResponse>(`${this.url}/curriculum`, {
      params: { ...scope },
    }).pipe(timeout(15000));
  }

  createBulk(scope: OfferingCurriculumScope, courses: readonly { courseId: number; teacherId: number }[]) {
    return this.http.post<CourseOffering[]>(`${this.url}/bulk`, { ...scope, courses }).pipe(timeout(15000));
  }

  create(fields: CourseOfferingFields) {
    return this.http.post<CourseOffering>(this.url, fields).pipe(timeout(15000));
  }

  update(id: number, fields: CourseOfferingFields) {
    return this.http.put<CourseOffering>(`${this.url}/${id}`, fields).pipe(timeout(15000));
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  overview({ academicSessionId, semesterId, departmentId }: CourseOfferingScope) {
    return this.http.get<CourseOfferingOverview>(`${this.url}/overview`, {
      params: this.scopeParams({ academicSessionId, semesterId, departmentId }),
    }).pipe(timeout(15000));
  }

  private scopeParams({ academicSessionId, semesterId, departmentId }: CourseOfferingScope) {
    return {
      ...(academicSessionId ? { academicSessionId } : {}),
      ...(semesterId ? { semesterId } : {}),
      ...(departmentId ? { departmentId } : {}),
    };
  }

  page({ courseId, academicSessionId, semesterId, departmentId, teacherId, programmeId, searchTerm, ...paging }: CourseOfferingQuery) {
    return this.http.get<CourseOfferingPage>(this.url, {
      params: {
        ...paging,
        ...(courseId ? { courseId } : {}),
        ...this.scopeParams({ academicSessionId, semesterId, departmentId }),
        ...(teacherId ? { teacherId } : {}),
        ...(programmeId ? { programmeId } : {}),
        ...(searchTerm?.trim() ? { searchTerm: searchTerm.trim() } : {}),
      },
    }).pipe(timeout(15000));
  }

  recentForCourse(courseId: number) {
    return this.http.get<{ courseOfferings: CourseOffering[] }>(this.url, {
      params: { courseId, page: 1, pageSize: 3, sortBy: 'semesterStartDate', sortDescending: true },
    }).pipe(timeout(15000), map(response => response.courseOfferings));
  }
}
