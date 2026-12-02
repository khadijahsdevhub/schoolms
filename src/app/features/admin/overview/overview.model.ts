export interface FacultyOption {
  id: number;
  name: string;
}

export interface OverviewScope {
  facultyId: number | null;
  facultyName: string | null;
  faculties: FacultyOption[];
}

export interface OverviewRow {
  id: number;
  name: string;
  studentCount: number;
  teacherCount: number;
}

export interface Headcounts {
  departmentCount: number;
  studentCount: number;
  teacherCount: number;
}

export interface OverviewResponse<TTotals extends Headcounts, TRow extends OverviewRow = OverviewRow> {
  scope: OverviewScope;
  totals: TTotals;
  breakdown: TRow[];
}
