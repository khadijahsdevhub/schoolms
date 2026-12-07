import { DatePipe, PercentPipe } from '@angular/common';
import { Component, computed, signal, TemplateRef } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { catchError, Observable, of, startWith, switchMap, tap } from 'rxjs';
import { Alert } from '../../../../shared/components/alert/alert';
import { DataTable, TableCellContext, TableColumn } from '../../../../shared/components/data-table/data-table';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { CourseOfferingService } from '../../../admin/course-offerings/services/course-offering.service';
import { SemesterService } from '../../../admin/semesters/services/semester.service';
import { campusTimeOffset, campusTimeToUtc, classSessionError } from '../../../class-sessions/class-session-display';
import { AttendanceDirectory, AttendanceOverview, AttendanceScope, AttendanceService, Coverage, coverageLabels, SessionCoverage } from '../../services/attendance.service';

@Component({
  selector: 'app-attendance-sessions',
  imports: [Alert, DataTable, DatePipe, PageHeader, Pagination, PercentPipe, ReactiveFormsModule, RouterLink, RouteTabs, SectionCard, StatCard, StatusBadge],
  templateUrl: './attendance-sessions.html',
  styleUrl: './attendance-sessions.scss',
})
export class AttendanceSessions {
  protected readonly isOverview: boolean;
  protected readonly tabs = [
    { label: 'Overview', link: '/admin/attendance' },
    { label: 'Directory', link: '/admin/attendance/directory' },
  ];
  protected readonly offset = campusTimeOffset;
  protected readonly labels = coverageLabels;
  protected readonly coverageOptions = Object.keys(coverageLabels) as Coverage[];
  protected readonly rowKey = (row: SessionCoverage) => row.id;
  protected readonly filters = new FormGroup({
    semesterId: new FormControl<number | null>(null),
    courseOfferingId: new FormControl<number | null>(null),
    from: new FormControl('', { nonNullable: true }),
    through: new FormControl('', { nonNullable: true }),
    coverage: new FormControl<Coverage | ''>('', { nonNullable: true }),
  });
  protected readonly invalidRange = signal(false);
  protected readonly routeParams;
  protected readonly order;
  protected readonly registerParams;
  protected readonly semesters;
  protected readonly offerings;
  protected readonly result;
  constructor(private readonly route: ActivatedRoute, private readonly router: Router,
    attendance: AttendanceService, semesters: SemesterService, offerings: CourseOfferingService) {
    this.isOverview = route.snapshot.data['overview'] === true;
    this.semesters = toSignal(semesters.list().pipe(catchError(() => of(null))));
    this.offerings = toSignal(offerings.lookup().pipe(catchError(() => of(null))));
    this.routeParams = toSignal(route.queryParamMap.pipe(
      tap(params => this.filters.setValue(this.filterValues(params))),
    ), { requireSync: true });
    this.order = computed(() => ({ key: 'startTime' as const, descending: this.routeParams().get('order') !== 'asc' }));
    this.registerParams = computed(() => {
      const params = this.routeParams();
      return { ...Object.fromEntries(params.keys.map(key => [key, params.get(key)])),
        source: this.isOverview ? 'overview' : 'directory' };
    });
    this.result = toSignal(toObservable(this.routeParams).pipe(switchMap(params => {
      const { semesterId, courseOfferingId, from, through, coverage } = this.filterValues(params);
      const validRange = !from || !through || from <= through;
      const nextDay = validRange && through ? new Date(Date.parse(through) + 86400000).toISOString().slice(0, 10) : '';
      const scope: AttendanceScope = {
        ...(semesterId ? { semesterId } : {}),
        ...(courseOfferingId ? { courseOfferingId } : {}),
        ...(validRange && from ? { from: campusTimeToUtc(from + 'T00:00') } : {}),
        ...(nextDay ? { to: campusTimeToUtc(nextDay + 'T00:00') } : {}),
      };
      const request: Observable<AttendanceOverview | AttendanceDirectory> = this.isOverview ? attendance.overview(scope) : attendance.sessions({
        ...scope, ...(coverage ? { coverage } : {}), page: this.positiveInt(params.get('page')) ?? 1,
        pageSize: 10, sortBy: 'startTime', sortDescending: params.get('order') !== 'asc',
      });
      return request.pipe(
        catchError(error => of(classSessionError(error, 'Could not load attendance.'))),
        startWith(undefined),
      );
    })));
  }

  protected apply(): void {
    const { semesterId, courseOfferingId, from, through, coverage } = this.filters.getRawValue();
    this.invalidRange.set(!!from && !!through && from > through);
    if (this.invalidRange()) return;
    void this.router.navigate([], {
      relativeTo: this.route, queryParamsHandling: 'merge',
      queryParams: { semesterId, courseOfferingId, from: from || null, through: through || null,
        coverage: !this.isOverview && coverage ? coverage : null, page: null },
    });
  }

  protected toggleDate(): void {
    this.navigateListing(null, this.order().descending ? 'asc' : null);
  }

  protected changePage(page: number): void {
    this.navigateListing(page, this.routeParams().get('order'));
  }

  private navigateListing(page: number | null, order: string | null): void {
    void this.router.navigate([], { relativeTo: this.route, queryParamsHandling: 'merge', queryParams: { page, order } });
  }

  private positiveInt(value: string | null): number | null {
    const number = Number(value);
    return Number.isInteger(number) && number > 0 && number <= 2147483647 ? number : null;
  }

  private dateParam(value: string | null): string {
    return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) ? value : '';
  }

  private filterValues(params: ParamMap): ReturnType<typeof this.filters.getRawValue> {
    const coverage = params.get('coverage') as Coverage;
    return {
      semesterId: this.positiveInt(params.get('semesterId')),
      courseOfferingId: this.positiveInt(params.get('courseOfferingId')),
      from: this.dateParam(params.get('from')),
      through: this.dateParam(params.get('through')),
      coverage: this.coverageOptions.includes(coverage) ? coverage : '',
    };
  }

  protected coverageLabel(coverage: Coverage): string {
    return coverageLabels[coverage];
  }

  protected overview(data: AttendanceOverview | AttendanceDirectory | undefined) {
    return data && 'recentSessions' in data ? data : undefined;
  }

  protected directory(data: AttendanceOverview | AttendanceDirectory | undefined) {
    return data && 'sessions' in data ? data : undefined;
  }

  protected columns(session: TemplateRef<TableCellContext<SessionCoverage>>, offering: TemplateRef<TableCellContext<SessionCoverage>>,
    date: TemplateRef<TableCellContext<SessionCoverage>>, counts: TemplateRef<TableCellContext<SessionCoverage>>,
    state: TemplateRef<TableCellContext<SessionCoverage>>): readonly TableColumn<SessionCoverage>[] {
    return [
      { key: 'topic', label: 'Session', rowHeader: true, template: session },
      { key: 'courseName', label: 'Offering', template: offering },
      { key: 'startTime', label: 'Date (WAT)', sortable: !this.isOverview, template: date },
      { key: 'markedCount', label: 'Marked / Expected', template: counts },
      { key: 'coverage', label: 'Coverage', template: state },
    ];
  }
}
