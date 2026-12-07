export interface TeacherOverviewQuery {
  facultyId?: number;
  departmentId?: number;
}

export interface TeacherOverviewResponse {
  scope: { facultyId: number | null; facultyName: string | null; departmentId: number | null; departmentName: string | null; };
  totals: { teacherCount: number; activeTeacherCount: number; assignedTeacherCount: number };
  breakdown: { departmentId: number; departmentName: string; teacherCount: number; offeringCount: number }[];
  offeringPeriod: string;
}
