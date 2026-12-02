export interface Programme {
  id: number;
  name: string;
  code: string;
  studyType: string;
  degreeType: string;
  durationInYears: number;
  departmentId: number;
  departmentName: string;
  requiredCreditUnits: number;
  studentCount: number;
}

export interface ProgrammeQuery {
  departmentId?: number;
  page: number;
  pageSize: number;
  sortBy: keyof Programme;
  sortDescending: boolean;
}

export interface ProgrammePage {
  programmes: Programme[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export type ProgrammeFields = Omit<Programme, 'id' | 'departmentName' | 'studentCount'>;

export interface ProgrammeOverviewResponse {
  scope: { departmentIds: number[] };
  totals: { programmeCount: number; departmentCount: number; studentCount: number };
  breakdown: { id: number; name: string; studentCount: number }[];
  degreeTypeBreakdown: { degreeType: string; programmeCount: number }[];
}

export interface ProgrammeDetailsResponse extends Programme {
  facultyId: number;
  facultyName: string;
  studentCountsByLevel: { level: number; studentCount: number }[];
}

export interface ProgrammeStudent {
  id: number;
  firstName: string;
  lastName: string;
  matricNumber: string;
  level: number;
  admissionYear: number;
}

export interface ProgrammeRoster {
  students: ProgrammeStudent[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}
