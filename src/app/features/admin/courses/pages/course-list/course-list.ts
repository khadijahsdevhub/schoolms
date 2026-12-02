import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, Inject, computed, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { ConfirmDialog } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import { CheckboxMultiSelect } from '../../../../../shared/components/checkbox-multi-select/checkbox-multi-select';
import { CourseProgrammeContext } from '../../components/course-programme-context/course-programme-context';
import { CourseEditor } from '../../components/course-editor/course-editor';
import { DataTable, TableAction, TableActionEvent, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { courseViews } from '../../course-views';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { downloadCsv } from '../../../../../shared/utils/download-csv';
import { DepartmentService } from '../../../departments/services/department.service';
import { CourseRecord, CourseQuery, CourseService } from '../../services/course.service';

@Component({
  selector: 'app-course-list',
  imports: [Alert, CheckboxMultiSelect, CourseProgrammeContext, NgTemplateOutlet, ConfirmDialog, CourseEditor, DataTable, PageHeader, Pagination, RouteTabs, SectionCard],
  templateUrl: './course-list.html',
  styleUrl: './course-list.scss',
})
export class CourseList {
  protected readonly views = courseViews;
  private readonly query = signal<CourseQuery>({
    page: 1, pageSize: 10, sortBy: 'name', sortDescending: false,
  });
  protected readonly programmeMode = signal(false);
  protected readonly facultyIds = signal<readonly number[]>([]);
  protected readonly departmentIds = signal<readonly number[]>([]);
  protected readonly departmentId = computed(() => this.departmentIds().length === 1 ? this.departmentIds()[0] : undefined);
  protected readonly sort = computed(() => ({
    key: this.query().sortBy, descending: this.query().sortDescending,
  }));
  protected readonly result;
  protected readonly rows = computed(() => this.result()?.courses ?? []);
  protected readonly faculties = computed(() => Array.from(new Map(
    (this.departments() ?? []).map(row => [row.facultyId, row.facultyName]),
  ), ([id, name]) => ({ id, name })));
  protected readonly departmentOptions = computed(() => (this.departments() ?? []).filter(row =>
    !this.facultyIds().length || this.facultyIds().includes(row.facultyId)));
  private readonly searchInput = new Subject<string>();
  private readonly search = signal('');
  protected readonly editing = signal<CourseRecord | 'new' | null>(null);
  protected readonly pendingDelete = signal<CourseRecord | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal('');
  protected opener?: HTMLElement;
  protected readonly actions: readonly TableAction<CourseRecord>[] = [
    { id: 'view', label: 'View', icon: 'fa-solid fa-arrow-up-right-from-square' },
    { id: 'edit', label: 'Edit', icon: 'fa-solid fa-pen' },
    { id: 'delete', label: 'Delete', icon: 'fa-solid fa-trash', danger: true },
  ];
  protected readonly departments;
  protected readonly pageSizes = [10, 25, 50];
  protected readonly rowKey = (course: CourseRecord) => course.id;
  protected readonly columns: readonly TableColumn<CourseRecord>[] = [
    { key: 'name', label: 'Course title', sortable: true, rowHeader: true, link: row => '/admin/courses/' + row.id },
    { key: 'code', label: 'Code', sortable: true },
    { key: 'departmentName', label: 'Department', sortable: true },
    { key: 'creditUnits', label: 'Credit units', sortable: true },
  ];

  constructor(
    private readonly courses: CourseService,
    departments: DepartmentService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly destroyRef: DestroyRef,
    @Inject(DOCUMENT) private readonly document: Document,
  ) {
    route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.facultyIds.set(this.readIds(params.getAll('facultyId')));
      this.departmentIds.set(this.readIds(params.getAll('departmentId')));
      this.changePage(1);
    });
    this.departments = toSignal(departments.list().pipe(catchError(() => of(null))));
    this.searchInput.pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed()).subscribe(search => {
      this.search.set(search);
      this.changePage(1);
    });
    const request = computed(() => ({
      programmeMode: this.programmeMode(), query: this.query(), search: this.search(),
      facultyIds: this.facultyIds(), departmentIds: this.departmentIds(), departments: this.facultyIds().length ? this.departments() : undefined,
    }));
    this.result = toSignal(toObservable(request).pipe(
      switchMap(({ programmeMode, query, search, facultyIds, departmentIds, departments }) => {
        if (programmeMode) return of(undefined);
        if (facultyIds.length && !departments) return of(departments === null ? null : undefined);
        const scoped = facultyIds.length ? (departments ?? [])
          .filter(row => facultyIds.includes(row.facultyId) && (!departmentIds.length || departmentIds.includes(row.id)))
          .map(row => row.id) : departmentIds;
        if ((facultyIds.length || departmentIds.length) && !scoped.length) {
          return of({ ...query, courses: [], totalCount: 0, totalPages: 0 });
        }
        const filters = { ...query, departmentId: scoped.length === 1 ? scoped[0] : undefined };
        const ids = new Set(scoped);
        const page = search || scoped.length > 1 ? courses.directoryRecords(filters).pipe(map(rows => {
          const matches = rows.filter(row =>
            (!ids.size || ids.has(row.departmentId)) &&
            (row.name.toLowerCase().includes(search) || row.code.toLowerCase().includes(search)),
          );
          const offset = (query.page - 1) * query.pageSize;
          return {
            courses: matches.slice(offset, offset + query.pageSize),
            page: query.page, pageSize: query.pageSize, totalCount: matches.length,
            totalPages: Math.ceil(matches.length / query.pageSize),
          };
        })) : courses.page(filters);
        return page.pipe(catchError(() => of(null)), startWith(undefined));
      }),
    ));
  }

  protected applySearch(value: string): void {
    this.searchInput.next(value.trim().toLowerCase());
  }

  protected openCreate(trigger: HTMLElement): void {
    this.opener = trigger;
    this.editing.set('new');
  }

  protected handleAction({ id, row, trigger }: TableActionEvent<CourseRecord>): void {
    if (id === 'view') {
      void this.router.navigate(['/admin/courses', row.id]);
      return;
    }
    this.opener = trigger;
    if (id === 'edit') {
      this.editing.set(this.result()?.courses.find(course => course.id === row.id) ?? null);
    } else if (id === 'delete') {
      this.pendingDelete.set(row);
    }
  }

  protected exportCsv(): void {
    const rows = this.rows();
    if (!rows.length) return;
    downloadCsv(this.document, 'courses.csv', [
      this.columns.map(column => column.label),
      ...rows.map(row => this.columns.map(column => row[column.key] ?? '')),
    ]);
  }

  protected deleteCourse(): void {
    const course = this.pendingDelete();
    if (!course || this.deleting()) return;
    this.deleting.set(true);
    this.courses.delete(course.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.changePage(1);
      },
      error: error => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.deleteError.set(error.error?.detail ?? error.error?.title ?? 'Could not delete the course.');
      },
    });
  }

  protected selectFaculties(ids: readonly number[]): void {
    const retained = this.departmentIds().filter(id => !ids.length || this.departments()?.some(
      row => row.id === id && ids.includes(row.facultyId),
    ));
    this.applyFilters(ids, retained);
  }

  protected selectDepartments(ids: readonly number[]): void {
    this.applyFilters(this.facultyIds(), ids);
  }

  private applyFilters(facultyIds: readonly number[], departmentIds: readonly number[]): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { facultyId: facultyIds.length ? facultyIds : null, departmentId: departmentIds.length ? departmentIds : null },
      queryParamsHandling: 'merge',
    });
  }

  private readIds(values: string[]): number[] {
    return [...new Set(values.map(Number).filter(id => Number.isInteger(id) && id > 0 && id <= 2147483647))];
  }

  protected sortBy(key: keyof CourseRecord): void {
    this.query.update(query => ({
      ...query, page: 1, sortBy: key, sortDescending: query.sortBy === key && !query.sortDescending,
    }));
  }

  protected changePage(page: number, pageSize = this.query().pageSize): void {
    this.query.update(query => ({ ...query, page, pageSize }));
  }
}
