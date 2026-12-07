import { DatePipe } from '@angular/common';
import { Component, computed, signal, TemplateRef } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap, tap } from 'rxjs';
import { Alert } from '../../../../shared/components/alert/alert';
import { DataTable, TableCellContext, TableColumn } from '../../../../shared/components/data-table/data-table';
import { LoadingState } from '../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../shared/components/route-tabs/route-tabs';
import { SearchableSelect } from '../../../../shared/components/searchable-select/searchable-select';
import { SectionCard } from '../../../../shared/components/section-card/section-card';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { CourseOfferingService } from '../../../admin/course-offerings/services/course-offering.service';
import { SemesterService } from '../../../admin/semesters/services/semester.service';
import { ENROLLMENT_VIEWS, enrollmentStatuses, enrollmentTone } from '../../enrollment-views';
import { EnrollmentSort, EnrollmentStatus } from '../../models/enrollment.model';
import { Enrollment, EnrollmentService } from '../../services/enrollment.service';

function positiveId(value: string | null): number {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : 0;
}

@Component({
  selector: 'app-enrollment-directory',
  imports: [Alert, DataTable, DatePipe, LoadingState, PageHeader, Pagination, RouteTabs, RouterLink, SearchableSelect, SectionCard, StatusBadge],
  templateUrl: './enrollment-directory.html',
  styleUrl: './enrollment-directory.scss',
})
export class EnrollmentDirectory {
  protected readonly views = ENROLLMENT_VIEWS;
  protected readonly statuses = enrollmentStatuses;
  protected readonly tone = enrollmentTone;
  protected readonly rowKey = (row: Enrollment) => row.id;
  protected readonly rosterMode: boolean;
  protected readonly semesterId;
  protected readonly offeringId;
  protected readonly semesters;
  protected readonly offering;
  protected readonly summary;
  protected readonly result;
  protected readonly selectedOffering = signal(0);
  protected readonly search = signal('');
  protected readonly status = signal<EnrollmentStatus | undefined>(undefined);
  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly order = signal<{ key: EnrollmentSort; descending: boolean }>({ key: 'enrollmentDate', descending: true });
  protected readonly offeringOptions = computed(() => [
    { id: 0, label: 'All offerings' },
    ...(this.summary()?.breakdown ?? []).map(row => ({ id: row.courseOfferingId, label: `${row.courseCode} · ${row.courseName}` })),
  ]);
  protected readonly rosterCounts = computed(() => this.summary()?.breakdown
    .find(row => row.courseOfferingId === this.offeringId()));

  constructor(enrollments: EnrollmentService, semesters: SemesterService, offerings: CourseOfferingService,
    private readonly route: ActivatedRoute, private readonly router: Router) {
    this.rosterMode = route.snapshot.data['roster'] === true;
    this.offeringId = toSignal(route.paramMap.pipe(
      map(params => positiveId(params.get('offeringId'))), distinctUntilChanged(),
      tap(() => this.page.set(1)),
    ), { initialValue: 0 });
    this.semesterId = toSignal(route.queryParamMap.pipe(
      map(params => positiveId(params.get('semesterId'))), distinctUntilChanged(),
      tap(() => { this.selectedOffering.set(0); this.page.set(1); }),
    ), { initialValue: 0 });
    this.semesters = this.rosterMode ? signal([]) : toSignal(semesters.list().pipe(catchError(() => of(null))));
    this.offering = toSignal(toObservable(this.offeringId).pipe(
      switchMap(id => id ? offerings.getById(id).pipe(catchError(() => of(null)), startWith(undefined)) : of(null)),
    ));
    const term = computed(() => this.rosterMode ? this.offering()?.semesterId : this.semesterId());
    this.summary = toSignal(toObservable(term).pipe(
      switchMap(id => id ? enrollments.overview(id).pipe(catchError(() => of(null)), startWith(undefined)) : of(undefined)),
    ));
    const query = computed(() => {
      const offering = this.rosterMode ? this.offering()?.id : this.selectedOffering();
      const semester = term();
      const status = this.status();
      const searchTerm = this.search().trim();
      if (this.rosterMode && !offering) return undefined;
      return {
        page: this.page(), pageSize: this.pageSize(), sortBy: this.order().key, sortDescending: this.order().descending,
        ...(offering ? { courseOfferingId: offering } : {}), ...(semester ? { semesterId: semester } : {}),
        ...(status ? { status } : {}), ...(searchTerm ? { searchTerm } : {}),
      };
    });
    this.result = toSignal(toObservable(query).pipe(
      switchMap(filters => filters ? enrollments.page(filters).pipe(catchError(() => of(null)), startWith(undefined)) : of(undefined)),
    ));
  }

  protected columns(student: TemplateRef<TableCellContext<Enrollment>>, course: TemplateRef<TableCellContext<Enrollment>>,
    date: TemplateRef<TableCellContext<Enrollment>>, status: TemplateRef<TableCellContext<Enrollment>>): readonly TableColumn<Enrollment>[] {
    return [
      { key: 'studentName', label: 'Student', rowHeader: true, template: student },
      { key: 'matricNumber', label: 'Matric number', sortable: true },
      ...(this.rosterMode ? [] : [{ key: 'courseName', label: 'Course offering', sortable: true, template: course } as const]),
      { key: 'enrollmentDate', label: 'Enrolled on', sortable: true, template: date },
      { key: 'status', label: 'Status', sortable: true, template: status },
    ];
  }

  protected selectSemester(semesterId: number): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { semesterId: semesterId || null }, queryParamsHandling: 'merge' });
  }

  protected setStatus(value: string): void {
    this.status.set(this.statuses.find(status => status === value));
    this.page.set(1);
  }

  protected sort(key: keyof Enrollment): void {
    if (key !== 'matricNumber' && key !== 'courseName' && key !== 'enrollmentDate' && key !== 'status') return;
    this.order.update(order => ({ key, descending: order.key === key && !order.descending }));
    this.page.set(1);
  }
}
