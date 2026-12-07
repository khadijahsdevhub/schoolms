import { Component, computed, DestroyRef, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap, tap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { ConfirmDialog } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import {
  DataTable,
  TableAction,
  TableActionEvent,
  TableColumn,
} from '../../../../../shared/components/data-table/data-table';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { Toast } from '../../../../../shared/components/toast/toast';
import { AcademicSessionService } from '../../../academic-sessions/services/academic-session.service';
import {
  CourseOffering,
  CourseOfferingService,
} from '../../../course-offerings/services/course-offering.service';
import { SemesterService } from '../../../semesters/services/semester.service';
import { TeacherEditor } from '../../components/teacher-editor/teacher-editor';
import { TeacherProfile, TeacherService } from '../../services/teacher.service';

@Component({
  selector: 'app-teacher-details',
  imports: [
    Alert,
    ConfirmDialog,
    DataTable,
    LoadingState,
    PageHeader,
    Pagination,
    RouteTabs,
    RouterLink,
    SectionCard,
    StatusBadge,
    TeacherEditor,
    Toast,
  ],
  templateUrl: './teacher-details.html',
  styleUrl: './teacher-details.scss',
})
export class TeacherDetails {
  protected readonly result;
  private readonly updated = signal<TeacherProfile | undefined>(undefined);
  protected readonly editor = signal<HTMLElement | undefined>(undefined);
  protected readonly accountAction = signal<'reactivate' | 'deactivate' | undefined>(undefined);
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');
  protected readonly notice = signal('');
  protected readonly filters;
  protected readonly sessions;
  protected readonly semesters;
  protected readonly visibleSemesters = computed(() => {
    const sessionId = this.filters().academicSessionId;
    return (this.semesters() ?? []).filter(
      (semester) => !sessionId || semester.academicSessionId === sessionId,
    );
  });
  protected readonly offerings;
  protected readonly rowKey = (row: CourseOffering) => row.id;
  protected readonly columns: readonly TableColumn<CourseOffering>[] = [
    { key: 'courseCode', label: 'Course code' },
    {
      key: 'courseName',
      label: 'Course',
      rowHeader: true,
      link: (row) => '/admin/course-offerings/' + row.id,
    },
    { key: 'academicSessionName', label: 'Academic session' },
    { key: 'semesterName', label: 'Semester' },
    { key: 'activeEnrollmentCount', label: 'Active enrollments' },
  ];
  protected readonly actions: readonly TableAction<CourseOffering>[] = [
    { id: 'view', label: 'View offering', icon: 'fa-solid fa-eye', iconOnly: true },
  ];

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly teachers: TeacherService,
    offerings: CourseOfferingService,
    sessions: AcademicSessionService,
    semesters: SemesterService,
    private readonly destroyRef: DestroyRef,
  ) {
    const loaded = toSignal(
      route.paramMap.pipe(
        map((params) => Number(params.get('id'))),
        distinctUntilChanged(),
        tap(() => {
          this.updated.set(undefined);
          this.editor.set(undefined);
          this.accountAction.set(undefined);
          this.busy.set(false);
          this.actionError.set('');
          this.notice.set('');
        }),
        switchMap((id) =>
          Number.isInteger(id) && id > 0 && id <= 2147483647
            ? teachers.getById(id).pipe(
                catchError((error) =>
                  of(error.status === 404 ? ('not-found' as const) : ('error' as const)),
                ),
                startWith(undefined),
              )
            : of('not-found' as const),
        ),
      ),
    );
    this.result = computed(() => this.updated() ?? loaded());
    const params = toSignal(route.queryParamMap, { initialValue: route.snapshot.queryParamMap });
    this.filters = computed(() => {
      const query = params();
      const id = (key: string) => {
        const value = Number(query.get(key));
        return Number.isInteger(value) && value > 0 && value <= 2147483647 ? value : undefined;
      };
      return {
        full: query.get('view') === 'offerings',
        academicSessionId: id('academicSessionId'),
        semesterId: id('semesterId'),
        page: id('page') ?? 1,
      };
    });
    const full = computed(() => this.filters().full);
    this.sessions = toSignal(
      toObservable(full).pipe(
        switchMap((show) =>
          show ? sessions.list().pipe(catchError(() => of(null))) : of(undefined),
        ),
      ),
    );
    this.semesters = toSignal(
      toObservable(full).pipe(
        switchMap((show) =>
          show ? semesters.list().pipe(catchError(() => of(null))) : of(undefined),
        ),
      ),
    );
    const scope = computed(() => {
      const teacher = loaded();
      if (!teacher || typeof teacher === 'string') return undefined;
      const { full, academicSessionId, semesterId, page } = this.filters();
      return {
        teacherId: teacher.id,
        page: full ? page : 1,
        pageSize: full ? 10 : 3,
        academicSessionId: full ? academicSessionId : undefined,
        semesterId: full ? semesterId : undefined,
      };
    });
    this.offerings = toSignal(
      toObservable(scope).pipe(
        switchMap((query) =>
          query
            ? offerings.page({ ...query, sortBy: 'semesterStartDate', sortDescending: true }).pipe(
                catchError(() => of(null)),
                startWith(undefined),
              )
            : of(undefined),
        ),
      ),
    );
  }

  protected onSaved(teacher: TeacherProfile): void {
    this.updated.set(teacher);
    this.editor.set(undefined);
    this.notice.set('Teacher department updated.');
  }

  protected changeAccount(teacher: TeacherProfile): void {
    const action = this.accountAction();
    if (!action || this.busy()) return;
    this.busy.set(true);
    this.teachers
      .setActive(teacher.id, action === 'reactivate')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          if (this.result() !== teacher) return;
          this.updated.set(updated);
          this.busy.set(false);
          this.accountAction.set(undefined);
          this.actionError.set('');
          this.notice.set(
            updated.isActive ? 'Teacher account reactivated.' : 'Teacher account deactivated.',
          );
        },
        error: (response) => {
          if (this.result() !== teacher) return;
          this.busy.set(false);
          this.accountAction.set(undefined);
          this.actionError.set(
            response.error?.detail ||
              response.error?.title ||
              'Could not change the teacher’s account status.',
          );
        },
      });
  }

  protected tabs(id: number) {
    const link = '/admin/teachers/' + id;
    return [
      { label: 'Overview', link },
      {
        label: 'Course offerings',
        link,
        queryParams: this.filters().full ? this.route.snapshot.queryParams : { view: 'offerings' },
      },
    ];
  }

  protected selectSession(value: string): void {
    const selected = this.semesters()?.find(
      (semester) => semester.id === this.filters().semesterId,
    );
    this.updateQuery({
      academicSessionId: value || null,
      ...(value && selected?.academicSessionId !== Number(value) ? { semesterId: null } : {}),
      page: null,
    });
  }

  protected selectSemester(value: string): void {
    this.updateQuery({ semesterId: value || null, page: null });
  }

  protected changePage(page: number): void {
    this.updateQuery({ page: page > 1 ? page : null });
  }

  protected viewOffering({ row }: TableActionEvent<CourseOffering>): void {
    void this.router.navigate(['/admin/course-offerings', row.id]);
  }

  private updateQuery(queryParams: Params): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }
}
