import { DatePipe } from '@angular/common';
import { Component, computed, signal, TemplateRef } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, distinctUntilChanged, map, of, startWith, Subject, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableCellContext, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { ClassSession, ClassSessionService } from '../../../../class-sessions/services/class-session.service';
import { EnrollmentService, OfferingEnrollment } from '../../../../enrollments/services/enrollment.service';
import { CourseService } from '../../../courses/services/course.service';
import { SemesterService } from '../../../semesters/services/semester.service';
import { CourseOfferingEditor } from '../../components/course-offering-editor/course-offering-editor';
import { CourseOfferingService } from '../../services/course-offering.service';

@Component({
  selector: 'app-course-offering-details',
  imports: [Alert, CourseOfferingEditor, DataTable, DatePipe, LoadingState, PageHeader, Pagination,
    RouteTabs, RouterLink, SectionCard, StatCard, StatusBadge],
  templateUrl: './course-offering-details.html',
  styleUrl: './course-offering-details.scss',
})
export class CourseOfferingDetails {
  protected readonly result;
  protected readonly editorOptions;
  protected readonly view;
  protected readonly sessionPage;
  protected readonly enrollmentPage;
  protected readonly enrollmentKey = (row: OfferingEnrollment) => row.id;
  protected readonly pageSize = 10;
  protected readonly sessionKey = (session: ClassSession) => session.id;
  protected readonly editOpener = signal<HTMLElement | undefined>(undefined);
  private readonly reload = new Subject<void>();

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    offerings: CourseOfferingService,
    courses: CourseService,
    semesters: SemesterService,
    classSessions: ClassSessionService,
    enrollments: EnrollmentService,
  ) {
    this.result = toSignal(route.paramMap.pipe(
      map(params => Number(params.get('id'))),
      distinctUntilChanged(),
      switchMap(id => {
        this.editOpener.set(undefined);
        if (!Number.isInteger(id) || id < 1 || id > 2147483647) return of('not-found' as const);
        return this.reload.pipe(
          startWith(undefined),
          switchMap(() => offerings.getById(id).pipe(
            switchMap(offering => combineLatest({
              offering: of(offering),
              course: courses.getById(offering.courseId).pipe(catchError(() => of(null)), startWith(undefined)),
              semester: semesters.getById(offering.semesterId).pipe(catchError(() => of(null)), startWith(undefined)),
              sessionCount: classSessions.countForOffering(offering.id).pipe(catchError(() => of(null)), startWith(undefined)),
            })),
            catchError(error => of(error.status === 404 ? 'not-found' as const : 'error' as const)),
          )),
          startWith(undefined),
        );
      }),
    ));
    const queryParams = toSignal(route.queryParamMap, { initialValue: route.snapshot.queryParamMap });
    this.view = computed(() => {
      const view = queryParams().get('view');
      return view === 'class-sessions' || view === 'enrollments' ? view : 'overview';
    });
    const request = computed(() => {
      const state = this.result();
      const view = this.view();
      if (view === 'overview' || !state || typeof state === 'string') return null;
      const page = Number(queryParams().get('page'));
      return { view, id: state.offering.id, page: Number.isInteger(page) && page > 0 && page <= 2147483647 ? page : 1 };
    });
    const requests = toObservable(request).pipe(
      distinctUntilChanged((previous, next) =>
        previous?.id === next?.id && previous?.page === next?.page && previous?.view === next?.view),
    );
    this.sessionPage = toSignal(requests.pipe(
      switchMap(scope => scope?.view === 'class-sessions'
        ? classSessions.pageForOffering(scope.id, scope.page, this.pageSize)
          .pipe(catchError(() => of(null)), startWith(undefined))
        : of(undefined)),
    ));
    this.enrollmentPage = toSignal(requests.pipe(
      switchMap(scope => scope?.view === 'enrollments'
        ? enrollments.pageForOffering(scope.id, scope.page, this.pageSize)
          .pipe(catchError(() => of(null)), startWith(undefined))
        : of(undefined)),
    ));
    this.editorOptions = toSignal(toObservable(this.editOpener).pipe(
      switchMap(opener => opener ? combineLatest({
        courses: courses.directoryRecords({ page: 1, pageSize: 100, sortBy: 'name', sortDescending: false }),
        semesters: semesters.list(),
      }).pipe(catchError(() => of(null)), startWith(undefined)) : of(undefined)),
    ));
  }

  protected enrollmentColumns(
    date: TemplateRef<TableCellContext<OfferingEnrollment>>,
    status: TemplateRef<TableCellContext<OfferingEnrollment>>,
  ): readonly TableColumn<OfferingEnrollment>[] {
    return [
      { key: 'studentName', label: 'Student', rowHeader: true },
      { key: 'matricNumber', label: 'Matric number' },
      { key: 'enrollmentDate', label: 'Enrollment date', template: date },
      { key: 'status', label: 'Status', template: status },
    ];
  }

  protected tabs(id: number) {
    const link = '/admin/course-offerings/' + id;
    return [
      { label: 'Overview', link },
      { label: 'Enrollments', link, queryParams: { view: 'enrollments' } },
      { label: 'Class sessions', link, queryParams: { view: 'class-sessions' } },
    ];
  }

  protected sessionColumns(
    start: TemplateRef<TableCellContext<ClassSession>>,
    end: TemplateRef<TableCellContext<ClassSession>>,
  ): readonly TableColumn<ClassSession>[] {
    return [
      { key: 'topic', label: 'Topic', rowHeader: true, link: row => '/admin/class-sessions/' + row.id },
      { key: 'startTime', label: 'Starts', template: start },
      { key: 'endTime', label: 'Ends', template: end },
    ];
  }

  protected changeSessionPage(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route, queryParams: { page: page > 1 ? page : null }, queryParamsHandling: 'merge',
    });
  }

  protected onSaved(): void {
    this.editOpener.set(undefined);
    this.reload.next();
  }
}
