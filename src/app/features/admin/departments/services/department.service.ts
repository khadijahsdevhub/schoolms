import { readPagedList } from '../../../../core/services/read-paged-list';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { overviewParams } from '../../overview/overview-request';
import { apiConfig } from '../../../../core/config/api.config';
import { map, timeout } from 'rxjs';
import { Department, DepartmentDetailsResponse, DepartmentFields, DepartmentOverviewResponse, DepartmentPage, DepartmentQuery } from '../models/department.model';

@Injectable({
  providedIn: 'root',
})
export class DepartmentService {
  constructor(private readonly http: HttpClient) {}

  private readonly url = `${apiConfig.baseUrl}/Departments`;

  overview(facultyIds: readonly number[]) {
    return this.http.get<DepartmentOverviewResponse>(`${this.url}/overview`, {
      params: overviewParams(facultyIds),
    }).pipe(timeout(15000));
  }

  page({ facultyId, ...query }: DepartmentQuery) {
    const params = facultyId === undefined ? query : { ...query, facultyId };
    return this.http.get<DepartmentPage>(this.url, { params }).pipe(
      timeout(15000),
      map(page => {
        if (!Array.isArray(page?.departments) || page.page !== query.page ||
            page.pageSize !== query.pageSize || !Number.isInteger(page.totalCount) ||
            !Number.isInteger(page.totalPages)) {
          throw new Error('Unexpected Department API response.');
        }
        return page;
      }),
    );
  }

  getById(id: number) {
    return this.http.get<DepartmentDetailsResponse>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  create(fields: DepartmentFields) {
    return this.http.post<Department>(this.url, fields).pipe(timeout(15000));
  }

  update(id: number, fields: DepartmentFields) {
    return this.http.put<Department>(`${this.url}/${id}`, fields).pipe(timeout(15000));
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`).pipe(timeout(15000));
  }

  list(sort?: Pick<DepartmentQuery, 'sortBy' | 'sortDescending' | 'facultyId'>) {
    const params: Record<string, string> = {};
    if (sort) {
      params['sortBy'] = sort.sortBy;
      params['sortDescending'] = String(sort.sortDescending);
      if (sort.facultyId !== undefined) params['facultyId'] = String(sort.facultyId);
    }
    return readPagedList<Department>(this.http, this.url, 'departments', params);
  }
}
