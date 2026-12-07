import { Component, computed, signal, TemplateRef } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap, tap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableAction, TableActionEvent, TableCellContext, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SearchableSelect } from '../../../../../shared/components/searchable-select/searchable-select';
import { STUDENTS_VIEWS } from '../../student-views';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { ProgrammeService } from '../../../programmes/services/programme.service';
import { programmeTitle } from '../../../programmes/programme-title';
import { StudentEditor } from '../../components/student-editor/student-editor';
import { StudentDetailsResponse, studentLevels, studentName } from '../../models/student.model';
import { StudentFilters, StudentService, StudentSort } from '../../services/student.service';
import { studentError } from '../../student-error';

type StudentRow = StudentDetailsResponse & { name: string };

@Component({
  selector: 'app-student-directory',
  imports: [Alert, DataTable, PageHeader, Pagination, RouteTabs, RouterLink, SearchableSelect, SectionCard, StatusBadge, StudentEditor],
  templateUrl: './student-directory.html',
  styleUrl: './student-directory.scss',
})
export class StudentDirectory {
  protected readonly views = STUDENTS_VIEWS;
  protected readonly query = signal<{ page: number; pageSize: number; key: 'name' | 'matricNumber' | 'level'; descending: boolean }>({
    page: 1, pageSize: 10, key: 'matricNumber', descending: false,
  });
  protected readonly result;
  protected readonly programmes;
  protected readonly programmeOptions = computed(() => [
    { id: 0, label: 'All programmes' }, ...(this.programmes() ?? []),
  ]);
  private readonly programmeNames = computed(() => new Map(this.programmes()?.map(row => [row.id, row.label])));
  protected readonly programmeId;
  protected readonly filters = signal<StudentFilters>({});
  protected readonly opener = signal<HTMLElement | undefined>(undefined);
  protected readonly levels = studentLevels;
  protected readonly years = Array.from({ length: new Date().getUTCFullYear() - 1999 },
    (_, index) => new Date().getUTCFullYear() - index);
  protected readonly rowKey = (row: StudentRow) => row.id;
  protected readonly actions: readonly TableAction<StudentRow>[] = [
    { id: 'view', label: 'View', icon: 'fa-solid fa-eye', iconOnly: true },
  ];
  protected columns(name: TemplateRef<TableCellContext<StudentRow>>, status: TemplateRef<TableCellContext<StudentRow>>): readonly TableColumn<StudentRow>[] {
    return [
      { key: 'name', label: 'Student', sortable: true, rowHeader: true, template: name },
      { key: 'matricNumber', label: 'Matric number', sortable: true },
      { key: 'programmeName', label: 'Programme' },
      { key: 'level', label: 'Level', sortable: true },
      { key: 'admissionYear', label: 'Admission year' },
      { key: 'isActive', label: 'Account status', template: status },
    ];
  }

  constructor(students: StudentService, programmes: ProgrammeService,
    private readonly router: Router, private readonly route: ActivatedRoute) {
    this.programmeId = toSignal(route.queryParamMap.pipe(
      map(params => {
        const id = Number(params.get('programmeId'));
        return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : undefined;
      }),
      distinctUntilChanged(),
      tap(() => this.changePage(1)),
    ));
    this.programmes = toSignal(programmes.overviewProgrammeNames([]).pipe(
      map(rows => rows.map(row => ({ id: row.id, label: programmeTitle(row), searchText: row.code }))
        .sort((a, b) => a.label.localeCompare(b.label))),
      catchError(() => of(null)),
    ));
    const request = computed(() => ({ ...this.query(), filters: { ...this.filters(), programmeId: this.programmeId() } }));
    this.result = toSignal(toObservable(request).pipe(
      switchMap(({ page, pageSize, key, descending, filters }) => {
        const sortBy: StudentSort = key === 'name' ? 'firstName' : key;
        return students.page(page, pageSize, sortBy, descending, filters).pipe(
          catchError(error => of(studentError(error, 'Could not load students.'))), startWith(undefined),
        );
      }),
    ));
  }

  protected readonly rows = computed(() => {
    const result = this.result();
    const names = this.programmeNames();
    return result && typeof result !== 'string' ? result.students.map(student => ({
      ...student, name: studentName(student), programmeName: names.get(student.programmeId) ?? student.programmeName,
    })) : [];
  });

  protected setProgramme(value: number): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { programmeId: value || null }, queryParamsHandling: 'merge' });
  }

  protected setFilter(key: 'searchTerm' | 'level' | 'admissionYear' | 'isActive', value: string): void {
    const filter = key === 'searchTerm' ? value : value === '' ? undefined : key === 'isActive' ? value === 'true' : Number(value);
    this.filters.update(filters => ({ ...filters, [key]: filter }));
    this.changePage(1);
  }

  protected onRegistered(student: StudentDetailsResponse): void {
    this.opener.set(undefined);
    void this.router.navigate(['/admin/students', student.id], { state: { registeredMatricNumber: student.matricNumber } });
  }

  protected view({ row }: TableActionEvent<StudentRow>): void {
    void this.router.navigate(['/admin/students', row.id]);
  }

  protected sort(key: keyof StudentRow): void {
    if (key !== 'name' && key !== 'matricNumber' && key !== 'level') return;
    this.query.update(query => ({ ...query, page: 1, key, descending: key === query.key && !query.descending }));
  }

  protected changePage(page: number): void {
    this.query.update(query => ({ ...query, page }));
  }
}
