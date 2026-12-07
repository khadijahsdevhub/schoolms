import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { timeout } from 'rxjs';
import { apiConfig } from '../../../core/config/api.config';

export const coverageLabels = {
  Upcoming: 'Upcoming',
  UnknownRoster: 'Roster unavailable',
  NoStudentsExpected: 'No students expected',
  Unmarked: 'Unmarked',
  PartiallyMarked: 'Partially marked',
  FullyMarked: 'Fully marked',
} as const;

export type Coverage = keyof typeof coverageLabels;
export const markStatuses = ['Present', 'Absent', 'Late'] as const;
export type MarkStatus = typeof markStatuses[number];
export type RegisterSort = 'studentName' | 'matricNumber' | 'status';
export interface RegisterQuery {
  page: number;
  searchTerm?: string;
  markStatus?: MarkStatus | 'Unmarked';
  sortBy?: RegisterSort;
  sortDescending?: boolean;
}

export interface AttendanceRowError {
  index: number;
  studentId: number | null;
  code: string;
}

interface PageMetadata {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface AttendanceScope {
  semesterId?: number;
  courseOfferingId?: number;
  from?: string;
  to?: string;
}

interface SessionHeader {
  id: number;
  topic: string;
  courseOfferingId: number;
  courseCode: string;
  courseName: string;
  semesterId: number;
  semesterName: string;
  startTime: string;
  endTime: string;
}

export interface SessionCoverage extends SessionHeader {
  recordedCount: number;
  markedCount: number | null;
  expectedCount: number | null;
  unmarkedCount: number | null;
  coverage: Coverage;
}

export interface AttendanceDirectory extends PageMetadata {
  sessions: SessionCoverage[];
}

export interface AttendanceOverview {
  scope: { [K in keyof Required<AttendanceScope>]: Required<AttendanceScope>[K] | null };
  totals: {
    sessionsWithMarks: number;
    fullyMarkedSessions: number;
    unknownRosterSessions: number;
    upcomingSessions: number;
    recordedCount: number;
    verifiedExpectedCount: number;
    verifiedMarkedCount: number;
    verifiedUnmarkedCount: number;
  };
  markingCoverage: number | null;
  presentRate: number | null;
  recentSessions: SessionCoverage[];
}

export interface RegisterStudent {
  studentId: number;
  studentName: string;
  matricNumber: string;
  eligibility: 'expected' | 'outsideRoster' | 'unknown';
  mark: { id: number; status: MarkStatus; version: string } | null;
}

export interface AttendanceRegister extends PageMetadata {
  session: SessionHeader & { teacherName: string };
  rosterState: 'verified' | 'provisional' | 'unknown';
  eligibilityInstantUtc: string | null;
  totals: {
    expectedCount: number | null;
    recordedCount: number;
    markedCount: number | null;
    unmarkedCount: number | null;
    outsideRosterMarkedCount: number | null;
  };
  students: RegisterStudent[];
}

export interface MarkChange {
  studentId: number;
  status: MarkStatus;
  expectedVersion: string | null;
}

@Injectable({ providedIn: 'root' })
export class AttendanceService {
  private readonly url = `${apiConfig.baseUrl}/Attendances`;

  constructor(private readonly http: HttpClient) {}

  overview(scope: AttendanceScope) {
    return this.http.get<AttendanceOverview>(`${this.url}/overview`, { params: { ...scope } }).pipe(timeout(15000));
  }

  sessions(query: AttendanceScope & {
    page: number; pageSize: number; sortBy: 'startTime'; sortDescending: boolean; coverage?: Coverage;
  }) {
    return this.http.get<AttendanceDirectory>(`${this.url}/sessions`, { params: { ...query } }).pipe(timeout(15000));
  }

  register(id: number, query: RegisterQuery) {
    return this.http.get<AttendanceRegister>(`${this.url}/class-session/${id}/register`, {
      params: { pageSize: 25, ...query },
    }).pipe(timeout(15000));
  }

  save(id: number, marks: MarkChange[], key: string) {
    return this.http.put<{ classSessionId: number; marks: (NonNullable<RegisterStudent['mark']> & { studentId: number })[] }>(
      `${this.url}/class-session/${id}/marks`, { marks }, { headers: { 'Idempotency-Key': key } },
    ).pipe(timeout(15000));
  }
}
