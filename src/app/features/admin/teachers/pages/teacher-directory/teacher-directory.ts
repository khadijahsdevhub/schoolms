import { Component, computed, signal, TemplateRef } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableAction, TableActionEvent, TableCellContext, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SearchableSelect } from '../../../../../shared/components/searchable-select/searchable-select';
import { TEACHERS_VIEWS } from '../../teacher-views';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { DepartmentService } from '../../../departments/services/department.service';
import { FacultyService } from '../../../faculties/services/faculty.service';
import { currentAcademicSession } from '../../../academic-sessions/models/academic-session.model';
import { AcademicSessionService } from '../../../academic-sessions/services/academic-session.service';
import { CourseOfferingService } from '../../../course-offerings/services/course-offering.service';
import { TeacherProfile, TeacherService, TeacherSort } from '../../services/teacher.service';

type TeacherRow = TeacherProfile & { offeringCount: number | string };

@Component({
  selector: 'app-teacher-directory',
  imports: [Alert, DataTable, PageHeader, Pagination, RouteTabs, RouterLink, SearchableSelect, SectionCard, StatusBadge],
  templateUrl: './teacher-directory.html',
  styleUrl: './teacher-directory.scss',
})
export class TeacherDirectory {
  protected readonly views = TEACHERS_VIEWS;
  protected readonly query = signal<{
    page: number; key: TeacherSort; descending: boolean; facultyId: number; departmentId: number; search: string; statusId: number;
  }>({ page: 1, key: 'firstName', descending: false, facultyId: 0, departmentId: 0, search: '', statusId: 0 });
  private readonly reload = signal(0);
  private readonly pageNumber = computed(() => this.query().page);
  private readonly records;
  private readonly departmentRecords;
  private readonly facultyRecords;
  protected readonly facultyOptions = computed(() => [
    { id: 0, label: 'All faculties' },
    ...(this.facultyRecords() ?? []).map(row => ({ id: row.id, label: row.name })),
  ]);
  protected readonly departmentOptions = computed(() => [
    { id: 0, label: 'All departments' },
    ...(this.departmentRecords() ?? []).filter(row => !this.query().facultyId || row.facultyId === this.query().facultyId)
      .map(row => ({ id: row.id, label: row.name })),
  ]);
  protected readonly filtersUnavailable = computed(() => this.departmentRecords() === null || this.facultyRecords() === null);
  private readonly departmentFaculties = computed(() => new Map(this.departmentRecords()?.map(row => [row.id, row.facultyId])));
  private readonly filtered = computed(() => {
    const records = this.records();
    if (!records) return records;
    const { facultyId, departmentId, statusId, search, key, descending } = this.query();
    const term = search.trim().toLowerCase();
    const faculties = this.departmentFaculties();
    return records.filter(row =>
      (!facultyId || faculties.get(row.departmentId) === facultyId) &&
      (!departmentId || row.departmentId === departmentId) &&
      (!statusId || row.isActive === (statusId === 1)) &&
      (!term || `${row.firstName} ${row.lastName}`.toLowerCase().includes(term) || row.email.toLowerCase().includes(term)),
    ).sort((a, b) => (descending ? -1 : 1) * String(a[key]).localeCompare(String(b[key])) || a.id - b.id);
  }, { equal: (a, b) => a === b || (!!a && !!b && a.length === b.length && a.every((row, index) => row === b[index])) });
  protected readonly result = computed(() => {
    const teachers = this.filtered();
    if (!teachers) return teachers;
    const page = this.pageNumber();
    const pageSize = 10;
    return { page, pageSize, totalCount: teachers.length, totalPages: Math.ceil(teachers.length / pageSize),
      teachers: teachers.slice((page - 1) * pageSize, page * pageSize) };
  });
  private readonly counts;
  protected readonly rows = computed<TeacherRow[]>(() => {
    const counts = this.counts();
    const page = this.result();
    return (page?.teachers ?? []).map(row => ({
      ...row, offeringCount: counts && counts.scope === page ? (counts.values.get(row.id) ?? 'Unavailable') : 'Loading…',
    }));
  });
  protected readonly rowKey = (row: TeacherRow) => row.id;
  protected readonly actions: readonly TableAction<TeacherRow>[] = [
    { id: 'view', label: 'View', icon: 'fa-solid fa-eye', iconOnly: true },
  ];

  constructor(teachers: TeacherService, departments: DepartmentService, faculties: FacultyService,
    sessions: AcademicSessionService, offerings: CourseOfferingService, private readonly router: Router) {
    this.departmentRecords = toSignal(departments.list({ sortBy: 'name', sortDescending: false }).pipe(catchError(() => of(null))));
    this.facultyRecords = toSignal(faculties.overviewRecords({ sortBy: 'name', sortDescending: false }).pipe(catchError(() => of(null))));
    this.records = toSignal(toObservable(this.reload).pipe(
      switchMap(() => teachers.list().pipe(catchError(() => of(null)), startWith(undefined))),
    ));
    const currentSession = toSignal(sessions.list().pipe(map(rows => currentAcademicSession(rows) ?? null), catchError(() => of(null))));
    const scope = computed(() => ({ page: this.result(), session: currentSession() }));
    this.counts = toSignal(toObservable(scope).pipe(switchMap(({ page, session }) => {
      if (!page?.teachers.length || session === undefined) return of(undefined);
      if (!session) return of({ scope: page, values: new Map<number, number | null>() });
      return forkJoin(page.teachers.map(row => offerings.page({
        page: 1, pageSize: 1, sortBy: 'courseName', sortDescending: false,
        teacherId: row.id, academicSessionId: session.id,
      }).pipe(map(result => [row.id, result.totalCount] as const),
        catchError(() => of([row.id, null] as const))))).pipe(
        map(values => ({ scope: page, values: new Map(values) })), startWith(undefined),
      );
    })));
  }

  protected columns(name: TemplateRef<TableCellContext<TeacherRow>>,
    status: TemplateRef<TableCellContext<TeacherRow>>): readonly TableColumn<TeacherRow>[] {
    return [
      { key: 'firstName', label: 'Teacher', rowHeader: true, sortable: true, template: name },
      { key: 'departmentName', label: 'Department', sortable: true },
      { key: 'email', label: 'Email', sortable: true },
      { key: 'offeringCount', label: 'Current session offerings' },
      { key: 'isActive', label: 'Account status', sortable: true, template: status },
    ];
  }

  protected view({ row }: TableActionEvent<TeacherRow>): void {
    void this.router.navigate(['/admin/teachers', row.id]);
  }

  protected selectFaculty(facultyId: number): void {
    this.query.update(query => ({ ...query, facultyId, departmentId: 0, page: 1 }));
  }

  protected filter(key: 'departmentId' | 'statusId', value: number): void;
  protected filter(key: 'search', value: string): void;
  protected filter(key: 'departmentId' | 'statusId' | 'search', value: number | string): void {
    this.query.update(query => ({ ...query, [key]: value, page: 1 }));
  }

  protected retry(): void {
    this.reload.update(value => value + 1);
  }

  protected sort(key: keyof TeacherRow): void {
    if (key !== 'firstName' && key !== 'departmentName' && key !== 'email' && key !== 'isActive') return;
    this.query.update(query => ({ ...query, key, descending: key === query.key && !query.descending, page: 1 }));
  }

  protected changePage(page: number): void {
    this.query.update(query => ({ ...query, page }));
  }
}
