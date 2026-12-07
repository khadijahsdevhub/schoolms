import { HttpErrorResponse } from '@angular/common/http';

export const campusTimeOffset = '+0100';

export function campusTimeToUtc(value: string): string {
  return new Date(value + '+01:00').toISOString();
}

export function classSessionError(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) return fallback;
  const details = Object.values(error.error?.errors ?? {}).flat()
    .filter((message): message is string => typeof message === 'string');
  if (details.length) return details.join(' ');
  return typeof error.error?.detail === 'string' ? error.error.detail : fallback;
}
