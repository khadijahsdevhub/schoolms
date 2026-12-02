import { CurriculumBatch, CurriculumFields, CurriculumPlacement, CurriculumResponse, CurriculumSlot, StudyPlanSlot } from '../models/curriculum.model';
import { readPagedList } from '../../../../core/services/read-paged-list';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map, timeout } from 'rxjs';

import { apiConfig } from '../../../../core/config/api.config';
import { Programme, ProgrammeDetailsResponse, ProgrammeFields, ProgrammeOverviewResponse, ProgrammePage, ProgrammeQuery, ProgrammeRoster } from '../models/programme.model';

@Injectable({ providedIn: 'root' })
export class ProgrammeService {
  private readonly url = `${apiConfig.baseUrl}/Programmes`;

  constructor(private readonly http: HttpClient) {}

  overview(departmentIds: readonly number[]) {
    return this.http.get<ProgrammeOverviewResponse>(`${this.url}/overview`, {
      params: this.departmentParams(departmentIds),
    }).pipe(timeout(15000));
  }

  overviewProgrammeNames(departmentIds: readonly number[]) {
    return readPagedList<Programme>(this.http, this.url, 'programmes', this.departmentParams(departmentIds));
  }

  private departmentParams(ids: readonly number[]): HttpParams {
    const unique = [...new Set(ids)];
    if (unique.length === 1) return new HttpParams().set('departmentId', unique[0]);
    return new HttpParams({ fromObject: unique.length ? { departmentIds: unique } : {} });
  }

  page({ departmentId, ...query }: ProgrammeQuery, departmentIds = departmentId === undefined ? [] : [departmentId], searchTerm = '') {
    const scope = this.departmentParams(departmentIds).appendAll(query);
    const params = searchTerm ? scope.set('searchTerm', searchTerm) : scope;
    return this.http.get<ProgrammePage>(this.url, { params }).pipe(
      timeout(15000),
      map(page => {
        if (!Array.isArray(page?.programmes) || page.page !== query.page ||
            page.pageSize !== query.pageSize || !Number.isInteger(page.totalCount) ||
            !Number.isInteger(page.totalPages)) {
          throw new Error('Unexpected Programme API response.');
        }
        return page;
      }),
    );
  }

  roster(id: number, page: number, pageSize: number, level?: number) {
    return this.http.get<ProgrammeRoster>(`${this.url}/${id}/students`, {
      params: { page, pageSize, ...(level === undefined ? {} : { level }) },
    }).pipe(timeout(15000));
  }

  curriculum(id: number, slot?: CurriculumSlot) {
    const params: Record<string, number> = {};
    if (slot) {
      if (slot.level !== null) params['level'] = slot.level;
      if (slot.studyYear !== null) params['studyYear'] = slot.studyYear;
      params['semesterPosition'] = slot.semesterPosition;
    }
    return this.http.get<CurriculumResponse>(`${this.url}/${id}/curriculum`, { params }).pipe(timeout(15000));
  }

  saveCurriculumPlan(id: number, slots: readonly StudyPlanSlot[]) {
    return this.http.put<CurriculumResponse>(`${this.url}/${id}/curriculum/plan`, { slots }).pipe(timeout(15000));
  }

  saveAssignment(id: number, fields: CurriculumFields, assignmentId?: number) {
    const url = `${this.url}/${id}/curriculum/assignments`;
    return (assignmentId === undefined
      ? this.http.post<CurriculumPlacement>(url, fields)
      : this.http.put<CurriculumPlacement>(`${url}/${assignmentId}`, fields)).pipe(timeout(15000));
  }

  addAssignments(id: number, batch: CurriculumBatch) {
    return this.http.post<CurriculumPlacement[]>(`${this.url}/${id}/curriculum/assignments/bulk`, batch)
      .pipe(timeout(15000));
  }

  removeAssignment(id: number, assignmentId: number) {
    return this.http.delete<void>(`${this.url}/${id}/curriculum/assignments/${assignmentId}`).pipe(timeout(15000));
  }

  getById(id: number) {
    return this.http.get<ProgrammeDetailsResponse>(`${this.url}/${id}`).pipe(timeout(15000));
  }
  list({ departmentId, sortBy, sortDescending }: ProgrammeQuery, departmentIds = departmentId === undefined ? [] : [departmentId]) {
    const params = this.departmentParams(departmentIds).appendAll({ sortBy, sortDescending });
    return readPagedList<Programme>(this.http, this.url, 'programmes', params);
  }

  create(fields: ProgrammeFields) {
    return this.http.post<Omit<Programme, 'studentCount'>>(this.url, fields).pipe(timeout(15000));
  }

  update(id: number, fields: ProgrammeFields) {
    return this.http.put<Omit<Programme, 'studentCount'>>(`${this.url}/${id}`, fields).pipe(timeout(15000));
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`).pipe(timeout(15000));
  }

}
