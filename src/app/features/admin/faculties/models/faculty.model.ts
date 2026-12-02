import { Headcounts, OverviewResponse } from '../../overview/overview.model';

export type FacultyOverviewResponse = OverviewResponse<Headcounts & { facultyCount: number }>;

export interface FacultyFields {
  name: string;
  code: string;
}

export interface Faculty extends FacultyFields {
  id: number;
}

export interface FacultyDepartment {
  id: number;
  name: string;
  code: string;
  programmeCount: number;
  studentCount: number;
  teacherCount: number;
}

export interface FacultyDetailsResponse extends Faculty {
  departmentCount?: number;
  programmeCount?: number;
  studentCount?: number;
  teacherCount?: number;
  departments?: FacultyDepartment[];
}

export interface FacultyListItem extends Faculty {
  departmentCount: number;
  teacherCount: number;
  studentCount: number;
}

export type FacultySortField = 'name' | 'code' | 'departmentCount' | 'teacherCount' | 'studentCount';

export interface FacultyQuery {
  page: number;
  pageSize: number;
  sortBy: FacultySortField;
  sortDescending: boolean;
}

export interface FacultyPage {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  faculties: FacultyListItem[];
}
