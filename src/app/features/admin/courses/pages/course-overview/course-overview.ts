import { Component, computed, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { MetricBars } from '../../../../../shared/components/metric-bars/metric-bars';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';
import { DepartmentService } from '../../../departments/services/department.service';
import { SemesterService } from '../../../semesters/services/semester.service';
import { courseViews } from '../../course-views';
import { CourseOverviewScope, CourseRecord, CourseService } from '../../services/course.service';

@Component({
  selector: 'app-course-overview',
  imports: [Alert, DataTable, LoadingState, MetricBars, PageHeader, RouterLink, RouteTabs, SectionCard, StatCard],
  templateUrl: './course-overview.html',
  styleUrl: './course-overview.scss',
})
export class CourseOverview {
  protected readonly departments;
  protected readonly semesters;
  protected readonly overview;
  protected readonly preview;
  protected readonly facultyId = signal<number | undefined>(undefined);
  protected readonly departmentId = signal<number | undefined>(undefined);
  protected readonly selectedSemesterId = signal<number | null | undefined>(undefined);
  private readonly retryCount = signal(0);
  private readonly today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date());

  protected readonly faculties = computed(() => Array.from(new Map(
    (this.departments() ?? []).map(row => [row.facultyId, row.facultyName]),
  ), ([id, name]) => ({ id, name })));
  protected readonly departmentOptions = computed(() => (this.departments() ?? [])
    .filter(row => this.facultyId() === undefined || row.facultyId === this.facultyId()));
  protected readonly directoryScope = computed(() => ({
    facultyId: this.facultyId(), departmentId: this.departmentId(),
  }));
  protected readonly views = computed(() => [
    courseViews[0], { ...courseViews[1], queryParams: this.directoryScope() },
  ]);
  protected readonly semester = computed(() => {
    const semesters = this.semesters() ?? [];
    const selected = this.selectedSemesterId();
    return selected === undefined
      ? semesters.find(row => row.startDate.slice(0, 10) <= this.today && this.today <= row.endDate.slice(0, 10))
      : semesters.find(row => row.id === selected);
  });
  protected readonly byDepartment = computed(() => (this.overview()?.byDepartment ?? [])
    .map(row => ({ label: row.departmentName, value: row.courseCount }))
    .sort((left, right) => right.value - left.value || left.label.localeCompare(right.label)));
  protected readonly byCreditUnits = computed(() => (this.overview()?.byCreditUnits ?? [])
    .map(row => ({ label: row.creditUnits === 1 ? '1 credit unit' : `${row.creditUnits} credit units`, value: row.courseCount })));
  protected readonly rowKey = (course: CourseRecord) => course.id;
  protected readonly columns: readonly TableColumn<CourseRecord>[] = [
    { key: 'code', label: 'Code', rowHeader: true, link: course => '/admin/courses/' + course.id },
    { key: 'name', label: 'Course title' },
    { key: 'departmentName', label: 'Department' },
    { key: 'creditUnits', label: 'Credit units' },
  ];

  constructor(courses: CourseService, departments: DepartmentService, semesters: SemesterService, route: ActivatedRoute) {
    this.facultyId.set(this.readId(route.snapshot.queryParamMap.getAll('facultyId')));
    this.departmentId.set(this.readId(route.snapshot.queryParamMap.getAll('departmentId')));
    this.departments = toSignal(departments.list().pipe(catchError(() => of(null))));
    this.semesters = toSignal(semesters.list().pipe(catchError(() => of(null))));
    const request = computed(() => ({
      pendingTerm: this.semesters() === undefined,
      scope: { ...this.directoryScope(), semesterId: this.semester()?.id },
      retry: this.retryCount(),
    }));
    this.overview = toSignal(toObservable(request).pipe(switchMap(({ pendingTerm, scope }) =>
      pendingTerm ? of(undefined) : courses.overview(this.presentScope(scope))
        .pipe(catchError(() => of(null)), startWith(undefined)),
    )));
    const directory = computed(() => ({ scope: this.directoryScope(), retry: this.retryCount() }));
    this.preview = toSignal(toObservable(directory).pipe(switchMap(({ scope }) =>
      courses.page({
        page: 1, pageSize: 5, sortBy: 'code', sortDescending: false, departmentId: scope.departmentId,
      }, scope.facultyId).pipe(map(page => page.courses), catchError(() => of(null)), startWith(undefined)),
    )));
  }

  protected selectFaculty(value: string): void {
    this.facultyId.set(value ? Number(value) : undefined);
    if (!this.departmentOptions().some(row => row.id === this.departmentId())) this.departmentId.set(undefined);
  }

  protected retry(): void { this.retryCount.update(value => value + 1); }

  private readId(values: string[]): number | undefined {
    const id = Number(values[0]);
    return values.length === 1 && Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : undefined;
  }

  private presentScope({ facultyId, departmentId, semesterId }: CourseOverviewScope): CourseOverviewScope {
    return {
      ...(facultyId === undefined ? {} : { facultyId }),
      ...(departmentId === undefined ? {} : { departmentId }),
      ...(semesterId === undefined ? {} : { semesterId }),
    };
  }
}
