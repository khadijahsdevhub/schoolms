import { readPagedList } from '../../../../core/services/read-paged-list';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { overviewParams } from '../../overview/overview-request';
import { map, timeout } from 'rxjs';

import { apiConfig } from '../../../../core/config/api.config';

import { Faculty, FacultyDetailsResponse, FacultyFields, FacultyListItem, FacultyOverviewResponse, FacultyPage, FacultyQuery } from '../models/faculty.model';

export class FacultyPageContractError extends Error {
  constructor() {
    super('The Faculty API returned an unexpected response. Restart the API using the updated backend build and retry.');
  }
}

@Injectable({ providedIn: 'root' })
export class FacultyService {
  private readonly url = `${apiConfig.baseUrl}/Faculties`;

  constructor(private readonly http: HttpClient) {}

  overview(facultyIds: readonly number[]) {
    return this.http.get<FacultyOverviewResponse>(`${this.url}/overview`, {
      params: overviewParams(facultyIds),
    }).pipe(timeout(15000));
  }

  list(query: FacultyQuery) {
    return this.http.get<FacultyPage | null>(this.url, { params: { ...query } }).pipe(
      timeout(15000),
      map((page) => {
        if (
          !page ||
          !Array.isArray(page.faculties) ||
          page.page !== query.page ||
          page.pageSize !== query.pageSize ||
          !Number.isInteger(page.totalCount) ||
          !Number.isInteger(page.totalPages)
        ) {
          throw new FacultyPageContractError();
        }
        return page;
      }),
    );
  }

  overviewRecords(sort?: Pick<FacultyQuery, 'sortBy' | 'sortDescending'>) {
    const params = sort ? { sortBy: sort.sortBy, sortDescending: String(sort.sortDescending) } : undefined;
    return readPagedList<FacultyListItem>(this.http, this.url, 'faculties', params);
  }

  getById(id: number) {
    return this.http.get<FacultyDetailsResponse>(`${this.url}/${id}`);
  }

  create(fields: FacultyFields) {
    return this.http.post<Faculty>(this.url, fields);
  }

  update(id: number, fields: FacultyFields) {
    return this.http.put<Faculty>(`${this.url}/${id}`, fields);
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
