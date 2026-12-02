export interface AcademicSession {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
}

export const academicToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date());

export function academicPhase(period: Pick<AcademicSession, 'startDate' | 'endDate'>, today = academicToday()) {
  if (today < period.startDate.slice(0, 10)) return { label: 'Upcoming', tone: 'warning' } as const;
  if (today > period.endDate.slice(0, 10)) return { label: 'Completed', tone: 'neutral' } as const;
  return { label: 'In progress', tone: 'success' } as const;
}

export function currentAcademicSession(
  sessions: readonly AcademicSession[],
): AcademicSession | undefined {
  const today = academicToday();
  return sessions
    .filter(
      (session) => session.startDate.slice(0, 10) <= today && today <= session.endDate.slice(0, 10),
    )
    .sort((left, right) => right.startDate.localeCompare(left.startDate))[0];
}
