import { academicToday } from '../academic-sessions/models/academic-session.model';
import { SemesterDetails } from './services/semester.service';

export const semesterViews = [
  { label: 'Overview', link: '/admin/semesters' },
  { label: 'Directory', link: '/admin/semesters/directory' },
];

export function enrollmentPhase(semester: SemesterDetails, today = academicToday()) {
  if (!semester.enrollmentStartDate || !semester.enrollmentEndDate) return 'Unavailable';
  if (today < semester.enrollmentStartDate.slice(0, 10)) return 'Upcoming';
  if (today > semester.enrollmentEndDate.slice(0, 10)) return 'Closed';
  return 'Open';
}
