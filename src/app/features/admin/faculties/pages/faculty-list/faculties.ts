import { downloadCsv } from '../../../../../shared/utils/download-csv';
import { DOCUMENT } from '@angular/common';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  Inject,
  OnInit,
  computed,
  isDevMode,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, expand, finalize, map, of, reduce, switchMap } from 'rxjs';

import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';

import { FacultyForm } from '../../components/faculty-form/faculty-form';
import {
  Faculty,
  FacultyFields,
  FacultyListItem,
  FacultyPage,
  FacultyQuery,
  FacultySortField,
} from '../../models/faculty.model';
import { FacultyPageContractError, FacultyService } from '../../services/faculty.service';
import { ConfirmDialog } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import { Alert } from '../../../../../shared/components/alert/alert';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import {
  DataTable,
  TableAction,
  TableActionEvent,
  TableColumn,
} from '../../../../../shared/components/data-table/data-table';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { Toast } from '../../../../../shared/components/toast/toast';

import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { facultyViews } from '../../faculty-views';

@Component({
  selector: 'app-faculties',
  imports: [
    FacultyForm,
    RouteTabs,
    FormDrawer,
    Alert,
    PageHeader,
    DataTable,
    Pagination,
    Toast,
    SectionCard,
    ConfirmDialog,
  ],
  templateUrl: './faculties.html',
  styleUrl: './faculties.scss',
})
export class Faculties implements OnInit {
  protected readonly views = facultyViews;
  protected readonly result = signal<FacultyPage | null>(null);
  protected readonly query = signal<FacultyQuery>({
    page: 1,
    pageSize: 10,
    sortBy: 'name',
    sortDescending: false,
  });
  private readonly requests = new Subject<FacultyQuery>();
  protected readonly sort = computed(() => ({
    key: this.query().sortBy,
    descending: this.query().sortDescending,
  }));
  protected readonly pendingDelete = signal<Faculty | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal('');
  protected readonly exporting = signal(false);
  protected readonly exportError = signal('');
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');
  protected readonly notice = signal('');
  protected opener?: HTMLElement;
  protected readonly editing = signal<Faculty | 'new' | null>(null);
  protected readonly pageSizes = [10, 25, 50] as const;
  protected readonly search = signal('');
  protected readonly rows = computed(() => this.result()?.faculties ?? []);
  protected readonly columns = computed<readonly TableColumn<FacultyListItem>[]>(() => [
    { key: 'name', label: 'Name', rowHeader: true, sortable: true, link: faculty => '/admin/faculties/' + faculty.id },
    { key: 'code', label: 'Code', sortable: true },
    { key: 'departmentCount', label: 'Departments', sortable: true },
    { key: 'teacherCount', label: 'Instructors', sortable: true },
    { key: 'studentCount', label: 'Students', sortable: true },
  ]);
  protected readonly actions: readonly TableAction<FacultyListItem>[] = [
    {
      id: 'view',
      label: 'View',
      icon: 'fa-solid fa-arrow-up-right-from-square',
      accessibleLabel: (faculty) => 'View ' + faculty.name,
    },
    {
      id: 'edit',
      label: 'Edit',
      icon: 'fa-solid fa-pen',
      accessibleLabel: (faculty) => 'Edit ' + faculty.name,
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: 'fa-solid fa-trash',
      iconOnly: true,
      danger: true,
      accessibleLabel: (faculty) => 'Delete ' + faculty.name,
    },
  ];
  protected readonly facultyKey = (faculty: Faculty) => faculty.id;

  constructor(
    private readonly facultyService: FacultyService,
    private readonly destroyRef: DestroyRef,
    private readonly router: Router,
    @Inject(DOCUMENT) private readonly document: Document,
  ) {
  }

  ngOnInit(): void {
    this.requests
      .pipe(
        switchMap((query) => this.fetchPage(query).pipe(
          switchMap((page) => {
            const lastPage = Math.max(1, page.totalPages);
            return page.page > lastPage
              ? this.fetchPage({ ...query, page: lastPage })
              : of(page);
          }),
          map((page) => {
            if (page.page > Math.max(1, page.totalPages)) {
              throw new Error('Faculty pagination changed during the request.');
            }
            return page;
          }),
          catchError((error: unknown) => {
            if (isDevMode()) {
              console.warn('[Faculties] Request failed', {
                query,
                kind: error instanceof Error ? error.constructor.name : 'Unknown',
                status: error instanceof HttpErrorResponse ? error.status : undefined,
              });
            }
            return of(error instanceof FacultyPageContractError ? error.message : 'Could not load faculties.');
          }),
        )),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        if (typeof result === 'string') {
          this.result.set(null);
          this.loadError.set(result);
          this.loading.set(false);
          return;
        }
        this.query.update((query) => ({ ...query, page: result.page }));
        this.result.set(result);
        this.loading.set(false);
        if (isDevMode()) {
          console.debug('[Faculties] Page applied', {
            page: result.page,
            rows: result.faculties.length,
            total: result.totalCount,
            loading: this.loading(),
          });
        }
      });
    this.load();
  }

  private fetchPage(query: FacultyQuery) {
    const search = this.search();
    if (!search) return this.facultyService.list(query);
    return this.facultyService.overviewRecords(query).pipe(map(records => {
      const matches = records.filter(row => this.matchesSearch(row, search));
      const offset = (query.page - 1) * query.pageSize;
      return {
        page: query.page,
        pageSize: query.pageSize,
        totalCount: matches.length,
        totalPages: Math.ceil(matches.length / query.pageSize),
        faculties: matches.slice(offset, offset + query.pageSize),
      };
    }));
  }

  protected applySearch(value: string, event: Event): void {
    event.preventDefault();
    const search = value.trim().toLowerCase();
    if (search === this.search()) return;
    this.search.set(search);
    this.setPage(1);
  }

  private matchesSearch(row: FacultyListItem, search: string): boolean {
    return row.name.toLowerCase().includes(search) || row.code.toLowerCase().includes(search);
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set('');
    if (isDevMode()) console.debug('[Faculties] Request started', this.query());
    this.requests.next(this.query());
  }

  protected setPageSize(pageSize: number): void {
    this.query.update((query) => ({ ...query, pageSize, page: 1 }));
    this.load();
  }

  protected setPage(page: number): void {
    this.query.update((query) => ({ ...query, page }));
    this.load();
  }

  protected sortBy(key: keyof FacultyListItem): void {
    if (key !== 'name' && key !== 'code' && key !== 'departmentCount' && key !== 'teacherCount' && key !== 'studentCount')
      return;
    const sortBy: FacultySortField = key;
    this.query.update((query) => ({
      ...query,
      page: 1,
      sortBy,
      sortDescending: query.sortBy === sortBy && !query.sortDescending,
    }));
    this.load();
  }

  protected selectAction(action: TableActionEvent<FacultyListItem>): void {
    if (action.id === 'view') void this.router.navigate(['/admin/faculties', action.row.id]);
    if (action.id === 'edit') this.openForm(action.row, action.trigger);
    if (action.id === 'delete') {
      action.trigger.focus();
      this.deleteError.set('');
      this.pendingDelete.set(action.row);
    }
  }

  protected deleteFaculty(): void {
    const faculty = this.pendingDelete();
    if (!faculty || this.deleting()) return;
    this.deleteError.set('');
    this.deleting.set(true);
    this.facultyService
      .delete(faculty.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleting.set(false)),
      )
      .subscribe({
        next: () => this.finishDelete('Faculty deleted.'),
        error: (error: HttpErrorResponse) => {
          this.pendingDelete.set(null);
          const message = [error.error?.detail, error.error?.message, error.error?.title]
            .find((value): value is string => typeof value === 'string' && !!value.trim());
          this.deleteError.set(message ?? 'Could not delete the faculty. Try again.');
          if (error.status === 404) this.load();
        },
      });
  }

  protected exportCsv(): void {
    if (this.exporting()) return;
    this.exportError.set('');
    this.exporting.set(true);
    const search = this.search();
    const query = { ...this.query(), page: 1, pageSize: 100 };
    this.facultyService
      .list(query)
      .pipe(
        expand((page) =>
          page.page < page.totalPages
            ? this.facultyService.list({ ...query, page: page.page + 1 })
            : EMPTY,
        ),
        reduce((rows, page) => {
          rows.push(...page.faculties);
          return rows;
        }, [] as FacultyListItem[]),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.exporting.set(false)),
      )
      .subscribe({
        next: (rows) => this.downloadCsv(rows.filter(row => this.matchesSearch(row, search))),
        error: () => this.exportError.set('Could not export faculties. Try again.'),
      });
  }

  private finishDelete(message: string): void {
    this.pendingDelete.set(null);
    this.notice.set(message);
    this.load();
  }

  private downloadCsv(rows: FacultyListItem[]): void {
    downloadCsv(this.document, 'faculties.csv', [
      ['Name', 'Code', 'Departments', 'Instructors', 'Students'],
      ...rows.map(row => [row.name, row.code, row.departmentCount, row.teacherCount, row.studentCount]),
    ]);
  }

  protected openForm(faculty: Faculty | 'new', trigger: HTMLElement): void {
    this.opener = trigger;
    this.saveError.set('');
    this.notice.set('');
    this.editing.set(faculty);
  }

  protected save(fields: FacultyFields): void {
    const editing = this.editing();
    if (!editing || this.saving()) return;

    this.saveError.set('');
    this.saving.set(true);
    const request =
      editing === 'new'
        ? this.facultyService.create(fields)
        : this.facultyService.update(editing.id, fields);

    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: () => {
          this.editing.set(null);
          this.notice.set(editing === 'new' ? 'Faculty added.' : 'Faculty updated.');
          this.load();
        },
        error: (error: HttpErrorResponse) => {
          switch (error.status) {
            case 409:
              this.saveError.set('A faculty with this code already exists.');
              break;
            case 404:
              this.saveError.set(
                'This faculty could not be found. Close the editor to return to the refreshed list.',
              );
              this.load();
              break;
            default:
              this.saveError.set('Could not save the faculty. Try again.');
          }
        },
      });
  }
}
