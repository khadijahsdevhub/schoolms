import { DatePipe } from '@angular/common';
import { Component, computed } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { SemesterService } from '../../../semesters/services/semester.service';
import { academicSessionTabs } from '../../academic-session-tabs';
import { academicPhase, academicToday, currentAcademicSession } from '../../models/academic-session.model';
import { AcademicSessionService } from '../../services/academic-session.service';

@Component({
  selector: 'app-academic-session-overview',
  imports: [Alert, DatePipe, LoadingState, PageHeader, RouteTabs, RouterLink, SectionCard, StatCard, StatusBadge],
  templateUrl: './academic-session-overview.html',
  styleUrl: './academic-session-overview.scss',
})
export class AcademicSessionOverview {
  protected readonly tabs = academicSessionTabs;
  protected readonly phase = academicPhase;
  protected readonly sessions;
  protected readonly calendar;
  protected readonly semesterPlaceholders = ['First semester', 'Second semester'];
  protected readonly upcomingPlaceholders = [
    { label: 'Session end', icon: 'fa-solid fa-bullhorn' },
    { label: 'Next session starts', icon: 'fa-solid fa-school' },
  ];
  protected readonly nextSession = computed(() => {
    const today = academicToday();
    return (this.sessions() ?? []).filter(session => session.startDate.slice(0, 10) > today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  });
  protected readonly totals = computed(() => {
    const sessions = this.sessions() ?? [];
    const totals = { 'Upcoming': 0, 'In progress': 0, 'Completed': 0 };
    const today = academicToday();
    for (const session of sessions) totals[academicPhase(session, today).label]++;
    return totals;
  });
  protected readonly upcoming = computed(() => {
    const today = academicToday();
    return (this.sessions() ?? []).flatMap(session => [
      { id: session.id, label: session.name + ' starts', date: session.startDate, icon: 'fa-solid fa-school' },
      { id: session.id, label: session.name + ' ends', date: session.endDate, icon: 'fa-solid fa-bullhorn' },
    ]).filter(event => event.date.slice(0, 10) >= today)
      .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  });

  constructor(sessions: AcademicSessionService, semesters: SemesterService) {
    const records = sessions.list().pipe(catchError(() => of(null)));
    this.sessions = toSignal(records);
    this.calendar = toSignal(toObservable(this.sessions).pipe(
      switchMap(records => {
        const session = currentAcademicSession(records ?? []);
        return session ? semesters.list(session.id).pipe(
          map(rows => ({ session, rows: [...rows].sort((a, b) => a.startDate.localeCompare(b.startDate)) })),
          catchError(() => of(null)), startWith(undefined),
        ) : of({ session: undefined, rows: [] });
      }),
    ));
  }
}
