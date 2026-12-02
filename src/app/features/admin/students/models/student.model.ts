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
}

export function studentName(student: Pick<StudentDetailsResponse, 'firstName' | 'lastName'>): string {
  return [student.firstName.trim(), student.lastName.trim()].filter(Boolean).join(' ');
}
