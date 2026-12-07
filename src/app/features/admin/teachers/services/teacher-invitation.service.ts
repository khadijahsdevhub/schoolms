import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { timeout } from 'rxjs';
import { apiConfig } from '../../../../core/config/api.config';

export type InvitationStatus = 'Pending' | 'Accepted' | 'Expired' | 'Revoked';
export type InvitationSort = 'email' | 'departmentName' | 'createdAtUtc' | 'expiresAtUtc' | 'status';

export interface TeacherInvitation {
  id: number;
  email: string;
  departmentId: number;
  departmentName: string;
  createdAtUtc: string;
  expiresAtUtc: string;
  acceptedAtUtc: string | null;
  status: InvitationStatus;
}

export interface IssuedTeacherInvitation {
  id: number;
  email: string;
  departmentId: number;
  expiresAtUtc: string;
  token: string;
}

interface InvitationPage {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  teacherInvitations: TeacherInvitation[];
}

@Injectable({
  providedIn: 'root',
})
export class TeacherInvitationService {
  private readonly url = `${apiConfig.baseUrl}/TeacherInvitations`;

  constructor(private readonly http: HttpClient) {}

  page(page: number, sortBy: InvitationSort, sortDescending: boolean, status: InvitationStatus | '') {
    return this.http.get<InvitationPage>(this.url, {
      params: { page, pageSize: 10, sortBy, sortDescending, ...(status ? { status } : {}) },
    }).pipe(timeout(15000));
  }

  create(fields: { email: string; departmentId: number; validityHours: number }) {
    return this.http.post<IssuedTeacherInvitation>(this.url, fields).pipe(timeout(15000));
  }

  revoke(id: number) {
    return this.http.post<TeacherInvitation>(`${this.url}/${id}/revoke`, null).pipe(timeout(15000));
  }

  resend(id: number) {
    return this.http.post<IssuedTeacherInvitation>(`${this.url}/${id}/resend`, null).pipe(timeout(15000));
  }
}
