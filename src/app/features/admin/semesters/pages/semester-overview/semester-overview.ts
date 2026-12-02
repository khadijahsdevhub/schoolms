import { DatePipe } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { EmptyState } from '../../../../../shared/components/empty-state/empty-state';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { academicPhase, AcademicSession, academicToday, currentAcademicSession } from '../../../academic-sessions/models/academic-session.model';
import { AcademicSessionService } from '../../../academic-sessions/services/academic-session.service';
import { enrollmentPhase, semesterViews } from '../../semester-views';
import { SemesterService } from '../../services/semester.service';

@Component({
  selector: 'app-semester-overview',
  imports: [Alert, DatePipe, EmptyState, LoadingState, PageHeader, RouteTabs, RouterLink, SectionCard, StatCard, StatusBadge],
  templateUrl: './semester-overview.html',
  styleUrl: './semester-overview.scss',
})
export class SemesterOverview {
  protected readonly sessions;
  protected readonly selectedId = signal<number | undefined>(undefined);
  protected readonly session = computed<AcademicSession | undefined>(() => {
    const sessions = this.sessions() ?? [];
    return sessions.find(session => session.id === this.selectedId()) ?? currentAcademicSession(sessions) ?? sessions[0];
  });
  protected readonly tabs = computed(() => [
    semesterViews[0], { ...semesterViews[1], queryParams: { academicSessionId: this.session()?.id } },
  ]);
  protected readonly result;
  protected readonly teachingPhase = academicPhase;
  protected readonly enrollmentPhase = enrollmentPhase;
  protected readonly totals = computed(() => {
    const today = academicToday();
    const totals = { inProgress: 0, upcoming: 0, enrollmentOpen: 0 };
    for (const row of this.result() ?? []) {
      const phase = academicPhase(row, today).label;
      if (phase === 'In progress') totals.inProgress++;
      if (phase === 'Upcoming') totals.upcoming++;
      if (enrollmentPhase(row, today) === 'Open') totals.enrollmentOpen++;
    }
    return totals;
  });

  constructor(sessions: AcademicSessionService, semesters: SemesterService) {
    this.sessions = toSignal(sessions.list().pipe(catchError(() => of(null))));
    this.result = toSignal(toObservable(this.session).pipe(
      switchMap(session => session
        ? semesters.list(session.id).pipe(catchError(() => of(null)), startWith(undefined))
        : of(undefined)),
    ));
  }
}
