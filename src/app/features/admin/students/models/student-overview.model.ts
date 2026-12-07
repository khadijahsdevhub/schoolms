export interface StudentOverviewQuery {
  facultyId?: number;
  departmentId?: number;
  programmeId?: number;
}

export interface StudentOverviewResponse {
  scope: { facultyId: number | null; facultyName: string | null; departmentId: number | null; departmentName: string | null; programmeId: number | null; programmeName: string | null; };
  totals: { studentCount: number; activeStudentCount: number; inactiveStudentCount: number };
  breakdown: {
    byLevel: { level: number; studentCount: number }[];
    byProgramme: { programmeId: number; programmeName: string; degreeType: string; studentCount: number }[];
  };
}
