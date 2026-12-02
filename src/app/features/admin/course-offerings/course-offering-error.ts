import { HttpErrorResponse } from '@angular/common/http';

export function courseOfferingError(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) return fallback;
  const problem = error.error;
  if (typeof problem === 'string') return problem.trim() || fallback;

  const validation = Object.values(problem?.errors ?? {}).flat()
    .filter((message): message is string => typeof message === 'string');
  return [problem?.detail, ...validation].filter(Boolean).join(' ') || problem?.title || fallback;
}
