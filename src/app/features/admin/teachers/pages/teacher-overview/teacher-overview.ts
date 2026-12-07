import { Component, computed, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { MetricBars } from '../../../../../shared/components/metric-bars/metric-bars';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SearchableSelect } from '../../../../../shared/components/searchable-select/searchable-select';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';
import { DepartmentService } from '../../../departments/services/department.service';
import { FacultyService } from '../../../faculties/services/faculty.service';
import { TeacherService } from '../../services/teacher.service';
import { TEACHERS_VIEWS } from '../../teacher-views';

@Component({
  selector: 'app-teacher-overview',
  imports: [Alert, LoadingState, MetricBars, PageHeader, RouteTabs, SearchableSelect, SectionCard, StatCard],
  templateUrl: './teacher-overview.html',
  styleUrl: './teacher-overview.scss',
})
export class TeacherOverview {
  protected readonly views = TEACHERS_VIEWS;
  protected readonly facultyId = signal(0);
  protected readonly departmentId = signal(0);
  protected readonly faculties;
  private readonly departmentRecords;
  private readonly scopedDepartments = computed(() => this.departmentRecords()?.filter(
    row => !this.facultyId() || row.facultyId === this.facultyId(),
  ) ?? []);
  protected readonly departments = computed(() => [
    { id: 0, label: 'All departments' },
    ...this.scopedDepartments().map(row => ({ id: row.id, label: row.name })),
  ]);
  protected readonly lookupFailed = computed(() =>
    this.faculties() === null || this.departmentRecords() === null);
  protected readonly result;
  protected readonly byDepartment = computed(() => [...(this.result()?.breakdown ?? [])]
    .sort((a, b) => b.teacherCount - a.teacherCount)
    .map(row => ({ label: row.departmentName, value: row.teacherCount })));
  protected readonly byOffering = computed(() => [...(this.result()?.breakdown ?? [])]
    .sort((a, b) => b.offeringCount - a.offeringCount)
    .map(row => ({ label: row.departmentName, value: row.offeringCount })));

  constructor(service: TeacherService, faculties: FacultyService, departments: DepartmentService) {
    this.faculties = toSignal(faculties.overviewRecords({ sortBy: 'name', sortDescending: false }).pipe(
      map(rows => [{ id: 0, label: 'All faculties' }, ...rows.map(row => ({ id: row.id, label: row.name }))]),
      catchError(() => of(null)),
    ));
    this.departmentRecords = toSignal(departments.list({ sortBy: 'name', sortDescending: false }).pipe(catchError(() => of(null))));
    const query = computed(() => ({
      ...(this.facultyId() ? { facultyId: this.facultyId() } : {}),
      ...(this.departmentId() ? { departmentId: this.departmentId() } : {}),
    }));
    this.result = toSignal(toObservable(query).pipe(
      switchMap(filters => service.overview(filters).pipe(catchError(() => of(null)), startWith(undefined))),
    ));
  }

  protected selectFaculty(id: number): void {
    this.facultyId.set(id);
    this.selectDepartment(0);
  }

  protected selectDepartment(id: number): void {
    this.departmentId.set(id);
  }
}
