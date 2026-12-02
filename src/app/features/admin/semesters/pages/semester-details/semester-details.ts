import { DatePipe } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, forkJoin, map, of, startWith, switchMap, tap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { DataTable, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { academicPhase } from '../../../academic-sessions/models/academic-session.model';
import { AcademicSessionService } from '../../../academic-sessions/services/academic-session.service';
import { CourseOffering, CourseOfferingService, CourseOfferingSort } from '../../../course-offerings/services/course-offering.service';
import { DepartmentService } from '../../../departments/services/department.service';
import { ProgrammeService } from '../../../programmes/services/programme.service';
import { programmeTitle } from '../../../programmes/programme-title';
import { TeacherService } from '../../../teachers/services/teacher.service';
import { SemesterCreate } from '../../components/semester-create/semester-create';
import { SemesterDetails as SemesterRecord, SemesterService } from '../../services/semester.service';

@Component({
  selector: 'app-semester-details',
  imports: [Alert, DataTable, DatePipe, LoadingState, PageHeader, Pagination, RouteTabs, RouterLink, SectionCard, SemesterCreate, StatusBadge],
  templateUrl: './semester-details.html',
  styleUrl: './semester-details.scss',
})
export class SemesterDetails {
  protected readonly result;
  protected readonly editOpener = signal<HTMLElement | undefined>(undefined);
  protected readonly editorSessions;
  private readonly savedSemester = signal<SemesterRecord | undefined>(undefined);
  protected readonly offerings;
  protected readonly showingOfferings;
  protected readonly filters;
  protected readonly options;
  protected readonly phase = academicPhase;
  protected readonly rowKey = (row: CourseOffering) => row.id;
  protected readonly columns: readonly TableColumn<CourseOffering>[] = [
    { key: 'courseCode', label: 'Code' },
    { key: 'courseName', label: 'Course', rowHeader: true, sortable: true, link: row => '/admin/course-offerings/' + row.id },
    { key: 'teacherName', label: 'Teacher', sortable: true, link: row => row.teacherId > 0 ? '/admin/teachers/' + row.teacherId : '' },
    { key: 'departmentName', label: 'Department', link: row => row.departmentId > 0 ? '/admin/departments/' + row.departmentId : '' },
    { key: 'activeEnrollmentCount', label: 'Active enrollments', sortable: true },
  ];

  constructor(private readonly route: ActivatedRoute, private readonly router: Router,
    semesters: SemesterService, offerings: CourseOfferingService, departments: DepartmentService,
    programmes: ProgrammeService, teachers: TeacherService, academicSessions: AcademicSessionService) {
    const loaded = toSignal(route.paramMap.pipe(
      map(params => Number(params.get('id'))),
      distinctUntilChanged(),
      tap(() => {
        this.editOpener.set(undefined);
        this.savedSemester.set(undefined);
      }),
      switchMap(id => Number.isInteger(id) && id > 0 && id <= 2147483647
        ? semesters.getById(id).pipe(catchError(error => of(error.status === 404 ? 'not-found' as const : 'error' as const)), startWith(undefined))
        : of('not-found' as const)),
    ));
    this.result = computed(() => this.savedSemester() ?? loaded());
    this.editorSessions = toSignal(toObservable(this.editOpener).pipe(
      switchMap(opener => opener
        ? academicSessions.list().pipe(catchError(() => of(null)), startWith(undefined))
        : of(undefined)),
    ));
    const params = toSignal(route.queryParamMap, { initialValue: route.snapshot.queryParamMap });
    this.showingOfferings = computed(() => params().get('view') === 'offerings');
    this.filters = computed(() => {
      const query = params();
      const id = (key: string) => {
        const value = Number(query.get(key));
        return Number.isInteger(value) && value > 0 && value <= 2147483647 ? value : undefined;
      };
      const key = query.get('sortBy');
      const sortBy: CourseOfferingSort = key === 'teacherName' || key === 'activeEnrollmentCount' ? key : 'courseName';
      return {
        page: id('page') ?? 1,
        searchTerm: query.get('searchTerm') ?? '',
        departmentId: id('departmentId'),
        programmeId: id('programmeId'),
        teacherId: id('teacherId'),
        sortBy,
        sortDescending: query.get('sortDescending') === 'true',
      };
    });
    this.options = toSignal(toObservable(this.showingOfferings).pipe(
      switchMap(show => show ? forkJoin({
        departments: departments.list().pipe(catchError(() => of(null))),
        programmes: programmes.overviewProgrammeNames([]).pipe(
          map(rows => rows.map(row => ({ id: row.id, label: programmeTitle(row) }))
            .sort((a, b) => a.label.localeCompare(b.label))),
          catchError(() => of(null)),
        ),
        teachers: teachers.list().pipe(catchError(() => of(null))),
      }) : of(undefined)),
    ));
    const scope = computed(() => {
      const semester = this.result();
      if (!this.showingOfferings() || !semester || typeof semester === 'string') return null;
      return { semesterId: semester.id, ...this.filters() };
    });
    this.offerings = toSignal(toObservable(scope).pipe(
      switchMap(query => query ? offerings.page({
        ...query, pageSize: 10,
      }).pipe(catchError(() => of(null)), startWith(undefined)) : of(undefined)),
    ));
  }

  protected onSaved(semester: SemesterRecord): void {
    this.savedSemester.set(semester);
    this.editOpener.set(undefined);
  }

  protected setFilter(key: 'departmentId' | 'programmeId' | 'teacherId' | 'searchTerm', value: string): void {
    this.updateQuery({ [key]: value || null, page: null }, key === 'searchTerm');
  }

  protected clearFilters(): void {
    this.updateQuery({ searchTerm: null, departmentId: null, programmeId: null, teacherId: null, page: null });
  }

  protected sort(key: keyof CourseOffering): void {
    if (key !== 'courseName' && key !== 'teacherName' && key !== 'activeEnrollmentCount') return;
    const current = this.filters();
    this.updateQuery({ sortBy: key, sortDescending: current.sortBy === key && !current.sortDescending, page: null });
  }

  protected tabs(id: number) {
    const link = '/admin/semesters/' + id;
    return [{ label: 'Overview', link }, { label: 'Course offerings', link, queryParams: { view: 'offerings' } }];
  }

  protected changePage(page: number): void {
    this.updateQuery({ page: page > 1 ? page : null });
  }

  private updateQuery(queryParams: Params, replaceUrl = false): void {
    void this.router.navigate([], {
      relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl,
    });
  }
}
