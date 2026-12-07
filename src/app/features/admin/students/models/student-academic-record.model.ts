export interface StudentTermFilters {
  academicSessionId?: number;
  semesterId?: number;
}

interface StudentCourseRecord {
  id: number;
  studentId: number;
  courseId: number;
  courseCode: string;
  courseName: string;
  status: string;
}

export interface StudentEnrollment extends StudentCourseRecord {
  courseOfferingId: number;
  academicSessionId: number;
  academicSessionName: string;
  semesterId: number;
  semesterName: string;
  enrollmentDate: string;
}

export interface StudentAttendance extends StudentCourseRecord {
  classSessionId: number;
  classTopic: string;
  classStartTime: string;
}

interface RecordPage {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface StudentEnrollmentsPage extends RecordPage {
  enrollments: StudentEnrollment[];
}

export interface StudentAttendancePage extends RecordPage {
  attendances: StudentAttendance[];
  statusCounts: { present: number; absent: number; late: number };
}
