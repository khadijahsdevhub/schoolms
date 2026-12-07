export interface StudentDetailsResponse {
  id: number;
  userId: number;
  programmeId: number;
  matricNumber: string;
  level: number;
  firstName: string;
  lastName: string;
  email: string;
  programmeName: string;
  admissionYear?: number | null;
  isActive?: boolean | null;
  phoneNumber?: string | null;
  departmentId?: number | null;
  departmentName?: string | null;
  facultyId?: number | null;
  facultyName?: string | null;
}

export interface StudentProfileFields {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
}

export interface StudentRegistration extends StudentProfileFields {
  password: string;
  programmeId: number;
  admissionYear: number;
  level: number;
}

export const studentLevels = Array.from({ length: 9 }, (_, index) => (index + 1) * 100);

export function studentName(student: Pick<StudentDetailsResponse, 'firstName' | 'lastName'>): string {
  return [student.firstName.trim(), student.lastName.trim()].filter(Boolean).join(' ');
}
