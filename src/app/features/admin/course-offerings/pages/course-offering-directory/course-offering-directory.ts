import { Component, computed, DestroyRef, signal, TemplateRef } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of, startWith, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { ConfirmDialog } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import { DataTable, TableAction, TableActionEvent, TableCellContext, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { AcademicSessionService } from '../../../academic-sessions/services/academic-session.service';
import { CourseService } from '../../../courses/services/course.service';
import { DepartmentService } from '../../../departments/services/department.service';
import { TeacherService } from '../../../teachers/services/teacher.service';
import { SemesterService } from '../../../semesters/services/semester.service';
import { CourseOfferingEditor } from '../../components/course-offering-editor/course-offering-editor';
import { BulkOfferingEditor } from '../../components/bulk-offering-editor/bulk-offering-editor';
import { courseOfferingTabs } from '../../course-offering-tabs';
import { courseOfferingError } from '../../course-offering-error';
import { CourseOffering, CourseOfferingQuery, CourseOfferingService } from '../../services/course-offering.service';

@Component({
  selector: 'app-course-offering-directory',
  imports: [Alert, BulkOfferingEditor, ConfirmDialog, CourseOfferingEditor, DataTable, PageHeader, Pagination, RouteTabs, RouterLink, SectionCard],
  templateUrl: './course-offering-directory.html',
  styleUrl: './course-offering-directory.scss',
})
export class CourseOfferingDirectory {
  protected readonly tabs = courseOfferingTabs;
  protected columns(course: TemplateRef<TableCellContext<CourseOffering>>): readonly TableColumn<CourseOffering>[] {
    return [
      { key: 'courseName', label: 'Course', sortable: true, rowHeader: true, template: course },
      { key: 'departmentName', label: 'Department' },
      { key: 'academicSessionName', label: 'Academic session' },
      { key: 'semesterName', label: 'Semester', sortable: true },
      { key: 'teacherName', label: 'Assigned instructor', sortable: true, link: row => row.teacherId > 0 ? '/admin/teachers/' + row.teacherId : '' },
      { key: 'activeEnrollmentCount', label: 'Active enrollments', sortable: true },
    ];
  }
  protected readonly rowKey = (row: CourseOffering) => row.id;
  protected readonly actions: readonly TableAction<CourseOffering>[] = [
    { id: 'view', label: 'View', icon: 'fa-solid fa-eye', iconOnly: true },
    { id: 'edit', label: 'Edit', icon: 'fa-solid fa-pen', iconOnly: true },
    { id: 'delete', label: 'Delete', icon: 'fa-solid fa-trash', iconOnly: true, danger: true },
  ];
  protected readonly editor = signal<{ offering: CourseOffering | null; opener: HTMLElement } | null>(null);
  protected readonly pendingDelete = signal<CourseOffering | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal('');
  private readonly refresh = signal(0);
  protected readonly pageSizes = [10, 25, 50];
  protected readonly paging = signal<Pick<CourseOfferingQuery, 'pageSize' | 'sortBy' | 'sortDescending'>>({
    pageSize: 10, sortBy: 'courseName', sortDescending: false,
  });
  private readonly selectedPage = signal<{ page: number; scope: object } | undefined>(undefined);
  private readonly params;
  protected readonly filters;
  protected readonly mode;
  protected readonly needsSemester;
  protected readonly courseOptions;
  protected readonly semesterOptions;
  protected readonly departmentOptions;
  protected readonly teacherOptions;
  protected readonly sessionOptions;
  protected readonly visibleSemesters;
  protected readonly result;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly offerings: CourseOfferingService,
    courses: CourseService,
    semesters: SemesterService,
    academicSessions: AcademicSessionService,
    departments: DepartmentService,
    teachers: TeacherService,
    private readonly destroyRef: DestroyRef,
  ) {
    this.params = toSignal(route.queryParamMap, { initialValue: route.snapshot.queryParamMap });
    this.mode = computed(() => this.params().get('mode') === 'all' ||
      (this.params().get('mode') !== 'semester' && this.filterId('courseId')) ? 'all' : 'semester');
    this.courseOptions = toSignal(courses.directoryRecords({
      page: 1, pageSize: 100, sortBy: 'name', sortDescending: false,
    }).pipe(catchError(() => of(null))));
    this.semesterOptions = toSignal(semesters.list().pipe(catchError(() => of(null))));
    this.filters = computed(() => {
      const semesterId = this.filterId('semesterId');
      const sessionId = this.filterId('academicSessionId');
      const semester = semesterId && (sessionId || this.mode() === 'semester')
        ? this.semesterOptions()?.find(option => option.id === semesterId) : undefined;
      return {
        courseId: this.mode() === 'all' ? this.filterId('courseId') : undefined,
        academicSessionId: sessionId ?? (this.mode() === 'semester' ? semester?.academicSessionId : undefined),
        semesterId: sessionId && semester && semester.academicSessionId !== sessionId ? undefined : semesterId,
        departmentId: this.filterId('departmentId'),
        teacherId: this.filterId('teacherId'),
        searchTerm: this.params().get('searchTerm') ?? '',
      };
    }, { equal: (a, b) => Object.keys(a).every(key => a[key as keyof typeof a] === b[key as keyof typeof b]) });
    this.needsSemester = computed(() => this.mode() === 'semester' &&
      (!this.filters().academicSessionId || !this.filters().semesterId));
    this.departmentOptions = toSignal(departments.list().pipe(catchError(() => of(null))));
    this.teacherOptions = toSignal(teachers.list().pipe(catchError(() => of(null))));
    this.sessionOptions = toSignal(academicSessions.list().pipe(catchError(() => of(null))));
    this.visibleSemesters = computed(() => {
      const sessionId = this.filters().academicSessionId;
      return (this.semesterOptions() ?? []).filter(semester => !sessionId || semester.academicSessionId === sessionId);
    });
    const query = computed(() => {
      const scope = this.filters();
      const selection = this.selectedPage();
      return {
        request: this.needsSemester() ? null : { ...this.paging(), ...scope, page: selection?.scope === scope ? selection.page : 1 },
        refresh: this.refresh(),
      };
    });
    this.result = toSignal(toObservable(query).pipe(
      switchMap(({ request }) => request
        ? offerings.page(request).pipe(catchError(() => of(null)), startWith(undefined))
        : of(undefined)),
    ));
  }

  protected setMode(mode: 'all' | 'semester'): void {
    this.selectedPage.set(undefined);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { mode, ...(mode === 'semester' ? { courseId: null } : {}) },
      queryParamsHandling: 'merge',
    });
  }

  protected openEditor(offering: CourseOffering | null, opener: HTMLElement): void {
    this.editor.set({ offering, opener });
  }

  protected onAction({ id, row, trigger }: TableActionEvent<CourseOffering>): void {
    if (id === 'view') void this.router.navigate(['/admin/course-offerings', row.id]);
    if (id === 'edit') this.openEditor(row, trigger);
    if (id === 'delete') this.pendingDelete.set(row);
  }

  protected onSaved(): void {
    this.editor.set(null);
    this.refresh.update(value => value + 1);
  }

  protected deleteOffering(): void {
    const offering = this.pendingDelete();
    if (!offering || this.deleting()) return;
    this.deleting.set(true);
    this.offerings.delete(offering.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        const page = this.result();
        if (page && page.page > 1 && page.courseOfferings.length === 1) this.changePage(page.page - 1);
        this.refresh.update(value => value + 1);
      },
      error: error => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.deleteError.set(courseOfferingError(error, 'Could not delete the offering.'));
      },
    });
  }

  protected setFilter(key: 'courseId' | 'academicSessionId' | 'semesterId' | 'departmentId' | 'teacherId' | 'searchTerm', value: string): void {
    const semester = this.semesterOptions()?.find(item => item.id === this.filters().semesterId);
    const clearSemester = key === 'academicSessionId' && !!value && semester?.academicSessionId !== Number(value);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [key]: value || null, ...(clearSemester ? { semesterId: null } : {}) },
      queryParamsHandling: 'merge',
      replaceUrl: key === 'searchTerm',
    });
  }

  protected changePage(page: number): void {
    this.selectedPage.set({ page, scope: this.filters() });
  }

  protected changePageSize(pageSize: number): void {
    this.selectedPage.set(undefined);
    this.paging.update(paging => ({ ...paging, pageSize }));
  }

  protected sort(key: keyof CourseOffering): void {
    if (key !== 'courseName' && key !== 'semesterName' && key !== 'teacherName' && key !== 'activeEnrollmentCount') return;
    this.selectedPage.set(undefined);
    this.paging.update(paging => ({
      ...paging, sortBy: key, sortDescending: key === paging.sortBy && !paging.sortDescending,
    }));
  }

  private filterId(key: string): number | undefined {
    const id = Number(this.params().get(key));
    return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : undefined;
  }
}
