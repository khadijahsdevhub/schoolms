import { FeedbackTone } from '../../shared/components/feedback-tone';

export const ENROLLMENT_VIEWS = [
  { label: 'Overview', link: '/admin/enrollments/overview' },
  { label: 'Directory', link: '/admin/enrollments' },
] as const;

export const enrollmentStatuses = ['Enrolled', 'Dropped', 'Completed'] as const;

export function enrollmentTone(status: string): FeedbackTone {
  if (status === 'Enrolled') return 'success';
  if (status === 'Dropped') return 'danger';
  return 'neutral';
}
