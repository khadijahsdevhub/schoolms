import { Headcounts, OverviewResponse, OverviewRow } from '../../overview/overview.model';

export interface DepartmentOverviewRow extends OverviewRow {
  facultyId: number;
  facultyName: string;
}

export type DepartmentOverviewResponse = OverviewResponse<Headcounts & { programmeCount: number }, DepartmentOverviewRow>;

export interface Department {
  id: number;
  name: string;
  code: string;
  facultyId: number;
  facultyName: string;
  programmeCount?: number;
  courseCount?: number | null;
  studentCount?: number;
  teacherCount?: number;
}

export type DepartmentFields = Pick<Department, 'name' | 'code' | 'facultyId'>;

export interface DepartmentProgramme {
  id: number;
  name: string;
  code: string;
  studyType: string;
  degreeType: string;
  durationInYears: number;
  requiredCreditUnits: number;
  studentCount: number;
}

export interface DepartmentDetailsResponse extends Department {
  programmes?: DepartmentProgramme[];
}

export type DepartmentSort = keyof Department;

export interface DepartmentQuery {
  facultyId?: number;
  page: number;
  pageSize: number;
  sortBy: DepartmentSort;
  sortDescending: boolean;
}

export interface DepartmentPage {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  departments: Department[];
}
