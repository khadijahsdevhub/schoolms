import { DatePipe } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../shared/components/alert/alert';
import { DataTable, TableColumn } from '../../../../shared/components/data-table/data-table';
import { EmptyState } from '../../../../shared/components/empty-state/empty-state';
import { LoadingState } from '../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { RouteTabs } from '../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { academicToday } from '../../../admin/academic-sessions/models/academic-session.model';
import { SemesterService } from '../../../admin/semesters/services/semester.service';
import { ENROLLMENT_VIEWS } from '../../enrollment-views';
import { EnrollmentOffering } from '../../models/enrollment.model';
import { EnrollmentService } from '../../services/enrollment.service';

@Component({
  selector: 'app-enrollment-overview',
  imports: [Alert, DataTable, DatePipe, EmptyState, LoadingState, PageHeader, RouteTabs, RouterLink, SectionCard, StatCard, StatusBadge],
  templateUrl: './enrollment-overview.html',
  styleUrl: './enrollment-overview.scss',
})
export class EnrollmentOverview {
  protected readonly views = ENROLLMENT_VIEWS;
  protected readonly semesters;
  protected readonly selectedId = signal(0);
  protected readonly semester = computed(() => {
    const rows = this.semesters() ?? [];
    const today = academicToday();
    return rows.find(row => row.id === this.selectedId()) ??
      rows.find(row => row.startDate.slice(0, 10) <= today && today <= row.endDate.slice(0, 10)) ?? rows[0];
  });
  protected readonly windowStatus = computed(() => {
    const term = this.semester();
    if (!term) return undefined;
    const start = Date.parse(term.enrollmentStartDate);
    const end = Date.parse(term.enrollmentEndDate);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return undefined;
    const now = Date.now();
    if (now < start) return { label: 'Upcoming', tone: 'warning' } as const;
    if (now >= end) return { label: 'Closed', tone: 'neutral' } as const;
    return { label: 'Open', tone: 'success' } as const;
  });
  protected readonly result;
  protected readonly rowKey = (row: EnrollmentOffering) => row.courseOfferingId;
  protected readonly columns: readonly TableColumn<EnrollmentOffering & { offering: string }>[] = [
    { key: 'offering', label: 'Course offering', rowHeader: true, link: row => '/admin/enrollments/offering/' + row.courseOfferingId },
    { key: 'enrolledCount', label: 'Enrolled' },
    { key: 'droppedCount', label: 'Dropped' },
    { key: 'completedCount', label: 'Completed' },
    { key: 'totalCount', label: 'Total' },
  ];
  protected readonly rows = computed(() => (this.result()?.breakdown ?? []).map(row => ({
    ...row, offering: `${row.courseCode} · ${row.courseName}`,
  })));

  constructor(enrollments: EnrollmentService, semesters: SemesterService) {
    this.semesters = toSignal(semesters.list().pipe(catchError(() => of(null))));
    this.result = toSignal(toObservable(computed(() => this.semester()?.id)).pipe(
      switchMap(id => id ? enrollments.overview(id).pipe(
        catchError(() => of(null)), startWith(undefined),
      ) : of(undefined)),
    ));
  }
}
