import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, Inject, computed, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, catchError, map, of, startWith, switchMap, timer } from 'rxjs';

import { AuthService } from '../../../../../core/auth/auth.service';
import { UserRole } from '../../../../../core/auth/user-role';
import { Alert } from '../../../../../shared/components/alert/alert';
import { CheckboxMultiSelect } from '../../../../../shared/components/checkbox-multi-select/checkbox-multi-select';
import { ConfirmDialog } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import { DataTable, TableAction, TableActionEvent, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { downloadCsv } from '../../../../../shared/utils/download-csv';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { FacultyService } from '../../../faculties/services/faculty.service';
import { DepartmentEditor } from '../../components/department-editor/department-editor';
import { departmentViews } from '../../department-views';
import { Department, DepartmentQuery } from '../../models/department.model';
import { DepartmentService } from '../../services/department.service';

@Component({
  selector: 'app-department-list',
  imports: [NgTemplateOutlet, Alert, CheckboxMultiSelect, ConfirmDialog, DataTable, DepartmentEditor, PageHeader, Pagination, RouteTabs, SectionCard],
  templateUrl: './department-list.html',
  styleUrl: './department-list.scss',
})
export class DepartmentList {
  private readonly query = signal<DepartmentQuery>({
    page: 1, pageSize: 10, sortBy: 'name', sortDescending: false,
  });
  protected readonly facultyIds = signal<readonly number[]>([]);
  protected readonly search = signal('');
  protected readonly sort = computed(() => ({
    key: this.query().sortBy, descending: this.query().sortDescending,
  }));
  protected readonly views = departmentViews;
  protected readonly pageSizes = [10, 25, 50];
  protected readonly result;
  protected readonly faculties;
  protected readonly isAdmin = computed(() => this.auth.currentUser()?.role === UserRole.SchoolAdmin);
  protected readonly rows = computed(() => this.result()?.departments ?? []);
  protected readonly editing = signal<Department | 'new' | null>(null);
  protected readonly pendingDelete = signal<Department | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected opener?: HTMLButtonElement;
  private readonly searchInput = new Subject<{ value: string; immediate: boolean }>();
  protected readonly rowKey = (row: Department) => row.id;
  private readonly baseColumns: readonly TableColumn<Department>[] = [
    { key: 'name', label: 'Name', sortable: true, rowHeader: true, link: row => '/admin/departments/' + row.id },
    { key: 'code', label: 'Code', sortable: true },
    { key: 'facultyName', label: 'Faculty', sortable: true },
  ];
  private readonly countColumns = computed<readonly TableColumn<Department>[]>(() => [
    { key: 'programmeCount', label: 'Programmes', sortable: true },
    { key: 'courseCount', label: 'Courses', sortable: true },
    { key: 'studentCount', label: 'Students', sortable: true },
    { key: 'teacherCount', label: 'Instructors', sortable: true },
  ]);
  protected readonly columns = computed(() =>
    this.isAdmin()
      ? [...this.baseColumns, ...this.countColumns()]
      : this.baseColumns,
  );
  protected readonly actions = computed<readonly TableAction<Department>[]>(() => [
    { id: 'view', label: 'View', icon: 'fa-solid fa-arrow-up-right-from-square', accessibleLabel: row => 'View ' + row.name },
    ...(this.isAdmin() ? [
      { id: 'edit', label: 'Edit', icon: 'fa-solid fa-pen' },
      { id: 'delete', label: 'Delete', icon: 'fa-solid fa-trash', danger: true },
    ] : []),
  ]);

  constructor(
    private readonly departments: DepartmentService,
    private readonly router: Router,
    private readonly auth: AuthService,
    facultyService: FacultyService,
    @Inject(DOCUMENT) private readonly document: Document,
    private readonly route: ActivatedRoute,
    private readonly destroyRef: DestroyRef,
  ) {
    this.searchInput.pipe(
      switchMap(({ value, immediate }) => immediate || !value ? of(value) : timer(250).pipe(map(() => value))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(value => {
      if (value === this.search()) return;
      this.search.set(value);
      this.changePage(1);
    });
    this.faculties = toSignal(facultyService.overviewRecords().pipe(catchError(() => of(null))));
    route.queryParamMap.pipe(takeUntilDestroyed(destroyRef)).subscribe(params => {
      const ids = (params.get('facultyIds') ?? params.get('facultyId') ?? '').split(',').map(Number)
        .filter(id => Number.isInteger(id) && id > 0 && id <= 2147483647);
      this.facultyIds.set([...new Set(ids)]);
      this.changePage(1);
    });
    const request = computed(() => ({ query: this.query(), search: this.search(), facultyIds: this.facultyIds() }));
    this.result = toSignal(toObservable(request).pipe(
      switchMap(({ query, search, facultyIds }) => {
        const scoped = { ...query, facultyId: facultyIds.length === 1 ? facultyIds[0] : undefined };
        const page = search || facultyIds.length > 1
          ? departments.list(scoped).pipe(map(rows => {
              const matches = rows.filter(row =>
                (!facultyIds.length || facultyIds.includes(row.facultyId)) &&
                (row.name.toLowerCase().includes(search) || row.code.toLowerCase().includes(search)),
              );
              const offset = (query.page - 1) * query.pageSize;
              return {
                page: query.page, pageSize: query.pageSize, totalCount: matches.length,
                totalPages: Math.ceil(matches.length / query.pageSize),
                departments: matches.slice(offset, offset + query.pageSize),
              };
            }))
          : departments.page(scoped);
        return page.pipe(catchError(() => of(null)), startWith(undefined));
      }),
    ));
  }

  protected sortBy(key: keyof Department): void {
    if (!this.columns().some(column => column.key === key && column.sortable)) return;
    this.query.update(query => ({
      ...query, page: 1, sortBy: key, sortDescending: query.sortBy === key && !query.sortDescending,
    }));
  }

  protected selectFaculties(ids: readonly number[]): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { facultyId: ids.length === 1 ? String(ids[0]) : null, facultyIds: ids.length > 1 ? ids.join(',') : null },
      queryParamsHandling: 'merge',
    });
  }

  protected applySearch(value: string, event?: Event): void {
    event?.preventDefault();
    this.searchInput.next({ value: value.trim().toLowerCase(), immediate: !!event });
  }

  protected openCreate(trigger: HTMLButtonElement): void {
    if (!this.isAdmin()) return;
    this.opener = trigger;
    this.editing.set('new');
  }

  protected changePage(page: number, pageSize = this.query().pageSize): void {
    this.query.update(query => ({ ...query, page, pageSize }));
  }

  protected exportCsv(): void {
    const columns = this.columns();
    const rows = this.rows();
    if (!rows.length) return;
    downloadCsv(this.document, 'departments.csv', [
      columns.map(column => column.label),
      ...rows.map(row => columns.map(column => row[column.key] ?? '')),
    ]);
  }

  protected handleAction(action: TableActionEvent<Department>): void {
    if (action.id === 'view') {
      void this.router.navigate(['/admin/departments', action.row.id]);
      return;
    }
    if (!this.isAdmin()) return;
    this.opener = action.trigger;
    this.error.set('');
    if (action.id === 'edit') {
      this.editing.set(action.row);
    } else if (action.id === 'delete') {
      this.pendingDelete.set(action.row);
    }
  }

  protected deleteDepartment(): void {
    const row = this.pendingDelete();
    if (!row || this.busy()) return;
    this.busy.set(true);
    this.departments.delete(row.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.busy.set(false);
        this.pendingDelete.set(null);
        this.changePage(1);
      },
      error: error => {
        this.busy.set(false);
        this.pendingDelete.set(null);
        this.error.set(error.error?.detail ?? error.error?.title ?? 'Could not delete the department.');
      },
    });
  }
}
