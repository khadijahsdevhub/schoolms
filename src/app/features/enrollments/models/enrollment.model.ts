export type EnrollmentStatus = 'Enrolled' | 'Dropped' | 'Completed';
export type EnrollmentSort = 'matricNumber' | 'courseName' | 'enrollmentDate' | 'status';

export interface EnrollmentQuery {
  page: number;
  pageSize: number;
  sortBy?: EnrollmentSort;
  sortDescending?: boolean;
  semesterId?: number;
  courseOfferingId?: number;
  status?: EnrollmentStatus;
  searchTerm?: string;
}

export interface EnrollmentCounts {
  totalCount: number;
  enrolledCount: number;
  droppedCount: number;
  completedCount: number;
}

export interface EnrollmentOffering extends EnrollmentCounts {
  courseOfferingId: number;
  courseCode: string;
  courseName: string;
}

export interface EnrollmentOverviewResponse {
  scope: { semesterId: number };
  totals: EnrollmentCounts;
  breakdown: EnrollmentOffering[];
}
