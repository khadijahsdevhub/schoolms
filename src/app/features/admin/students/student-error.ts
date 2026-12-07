import { HttpErrorResponse } from '@angular/common/http';

export function studentError(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) return fallback;
  const problem = error.error;
  const validation = Object.values(problem?.errors ?? {}).flat()
    .filter((message): message is string => typeof message === 'string');
  if (validation.length) return validation.join(' ');
  if (typeof problem?.detail === 'string' && problem.detail) return problem.detail;
  switch (error.status) {
    case 401: return 'Sign in again to continue.';
    case 403: return 'You do not have permission to perform this action.';
    case 404: return 'The requested record could not be found.';
    case 409: return 'A student account with this email already exists.';
    default: return typeof problem?.title === 'string' ? problem.title : fallback;
  }
}
