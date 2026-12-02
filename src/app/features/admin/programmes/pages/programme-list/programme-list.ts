import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, Inject, computed, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { CheckboxMultiSelect } from '../../../../../shared/components/checkbox-multi-select/checkbox-multi-select';
import { ConfirmDialog } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import { ProgrammeEditor } from '../../components/programme-editor/programme-editor';
import { DataTable, TableAction, TableActionEvent, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { programmeViews } from '../../programme-views';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { downloadCsv } from '../../../../../shared/utils/download-csv';
import { DepartmentService } from '../../../departments/services/department.service';
import { Programme, ProgrammeQuery } from '../../models/programme.model';
import { programmeTitle } from '../../programme-title';
import { ProgrammeService } from '../../services/programme.service';

@Component({
  selector: 'app-programme-list',
  imports: [Alert, CheckboxMultiSelect, NgTemplateOutlet, ConfirmDialog, ProgrammeEditor, DataTable, PageHeader, Pagination, RouteTabs, SectionCard],
  templateUrl: './programme-list.html',
  styleUrl: './programme-list.scss',
})
export class ProgrammeList {
  protected readonly views = programmeViews;
  private readonly query = signal<ProgrammeQuery>({
    page: 1, pageSize: 10, sortBy: 'name', sortDescending: false,
  });
  protected readonly departmentIds = signal<readonly number[]>([]);
  protected readonly departmentId = computed(() => this.departmentIds().length === 1 ? this.departmentIds()[0] : undefined);
  protected readonly sort = computed(() => ({
    key: this.query().sortBy, descending: this.query().sortDescending,
  }));
  protected readonly result;
  protected readonly rows = computed(() =>
    (this.result()?.programmes ?? []).map(programme => ({ ...programme, name: programmeTitle(programme) })),
  );
  private readonly searchInput = new Subject<string>();
  private readonly search = signal('');
  protected readonly editing = signal<Programme | 'new' | null>(null);
  protected readonly pendingDelete = signal<Programme | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal('');
  protected opener?: HTMLElement;
  protected readonly actions: readonly TableAction<Programme>[] = [
    { id: 'view', label: 'View', icon: 'fa-solid fa-arrow-up-right-from-square' },
    { id: 'edit', label: 'Edit', icon: 'fa-solid fa-pen' },
    { id: 'delete', label: 'Delete', icon: 'fa-solid fa-trash', danger: true },
  ];
  protected readonly departments;
  protected readonly pageSizes = [10, 25, 50];
  protected readonly rowKey = (programme: Programme) => programme.id;
  protected readonly columns: readonly TableColumn<Programme>[] = [
    { key: 'name', label: 'Name', sortable: true, rowHeader: true, link: row => '/admin/programmes/' + row.id },
    { key: 'code', label: 'Code', sortable: true },
    { key: 'departmentName', label: 'Department', sortable: true },
    { key: 'studyType', label: 'Study type', sortable: true },
    { key: 'durationInYears', label: 'Duration (years)', sortable: true },
    { key: 'studentCount', label: 'Students', sortable: true },
  ];

  constructor(
    private readonly programmes: ProgrammeService,
    departments: DepartmentService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly destroyRef: DestroyRef,
    @Inject(DOCUMENT) private readonly document: Document,
  ) {
    route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const ids = params.getAll('departmentId').map(Number)
        .filter(id => Number.isInteger(id) && id > 0 && id <= 2147483647);
      this.departmentIds.set([...new Set(ids)]);
      this.changePage(1);
    });
    this.departments = toSignal(departments.list().pipe(catchError(() => of(null))));
    this.searchInput.pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed()).subscribe(search => {
      this.search.set(search);
      this.changePage(1);
    });
    const request = computed(() => ({ query: this.query(), search: this.search(), departmentIds: this.departmentIds() }));
    this.result = toSignal(toObservable(request).pipe(
      switchMap(({ query, search, departmentIds }) => {
        const page = search ? programmes.list(query, [...departmentIds]).pipe(map(rows => {
          const matches = rows.filter(row =>
            programmeTitle(row).toLowerCase().includes(search) || row.code.toLowerCase().includes(search),
          );
          const offset = (query.page - 1) * query.pageSize;
          return {
            programmes: matches.slice(offset, offset + query.pageSize),
            page: query.page, pageSize: query.pageSize, totalCount: matches.length,
            totalPages: Math.ceil(matches.length / query.pageSize),
          };
        })) : programmes.page(query, [...departmentIds]);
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

  protected handleAction({ id, row, trigger }: TableActionEvent<Programme>): void {
    if (id === 'view') {
      void this.router.navigate(['/admin/programmes', row.id]);
      return;
    }
    this.opener = trigger;
    if (id === 'edit') {
      this.editing.set(this.result()?.programmes.find(programme => programme.id === row.id) ?? null);
    } else if (id === 'delete') {
      this.pendingDelete.set(row);
    }
  }

  protected exportCsv(): void {
    const rows = this.rows();
    if (!rows.length) return;
    downloadCsv(this.document, 'programmes.csv', [
      this.columns.map(column => column.label),
      ...rows.map(row => this.columns.map(column => row[column.key] ?? '')),
    ]);
  }

  protected deleteProgramme(): void {
    const programme = this.pendingDelete();
    if (!programme || this.deleting()) return;
    this.deleting.set(true);
    this.programmes.delete(programme.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.changePage(1);
      },
      error: error => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.deleteError.set(error.error?.detail ?? error.error?.title ?? 'Could not delete the programme.');
      },
    });
  }

  protected selectDepartments(ids: readonly number[]): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { departmentId: ids.length ? ids : null },
      queryParamsHandling: 'merge',
    });
  }

  protected sortBy(key: keyof Programme): void {
    this.query.update(query => ({
      ...query, page: 1, sortBy: key, sortDescending: query.sortBy === key && !query.sortDescending,
    }));
  }

  protected changePage(page: number, pageSize = this.query().pageSize): void {
    this.query.update(query => ({ ...query, page, pageSize }));
  }
}
