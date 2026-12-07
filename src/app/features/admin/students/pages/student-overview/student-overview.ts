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
import { programmeTitle } from '../../../programmes/programme-title';
import { ProgrammeService } from '../../../programmes/services/programme.service';
import { StudentService } from '../../services/student.service';
import { STUDENTS_VIEWS } from '../../student-views';

@Component({
  selector: 'app-student-overview',
  imports: [
    Alert,
    LoadingState,
    MetricBars,
    PageHeader,
    RouteTabs,
    SearchableSelect,
    SectionCard,
    StatCard,
  ],
  templateUrl: './student-overview.html',
  styleUrl: './student-overview.scss',
})
export class StudentOverview {
  protected readonly views = STUDENTS_VIEWS;
  protected readonly facultyId = signal(0);
  protected readonly departmentId = signal(0);
  protected readonly programmeId = signal(0);
  protected readonly faculties;
  private readonly departmentRecords;
  private readonly scopedDepartments = computed(
    () =>
      this.departmentRecords()?.filter(
        (row) => !this.facultyId() || row.facultyId === this.facultyId(),
      ) ?? [],
  );
  protected readonly departments = computed(() => [
    { id: 0, label: 'All departments' },
    ...this.scopedDepartments().map((row) => ({ id: row.id, label: row.name })),
  ]);
  private readonly programmeRecords;
  protected readonly programmes = computed(() => {
    const departments = new Set(this.scopedDepartments().map((row) => row.id));
    const rows = this.programmeRecords() ?? [];
    const scoped = rows.filter((row) =>
      this.departmentId()
        ? row.departmentId === this.departmentId()
        : !this.facultyId() || departments.has(row.departmentId),
    );
    return [
      { id: 0, label: 'All programmes' },
      ...scoped.map((row) => ({ id: row.id, label: programmeTitle(row), searchText: row.code })),
    ];
  });
  protected readonly lookupFailed = computed(
    () =>
      this.faculties() === null ||
      this.departmentRecords() === null ||
      this.programmeRecords() === null,
  );
  protected readonly result;
  protected readonly byLevel = computed(() =>
    (this.result()?.breakdown.byLevel ?? []).map((row) => ({
      label: `${row.level} Level`,
      value: row.studentCount,
    })),
  );
  protected readonly byProgramme = computed(() =>
    [...(this.result()?.breakdown.byProgramme ?? [])]
      .sort((a, b) => b.studentCount - a.studentCount)
      .map((row) => ({
        label: programmeTitle({ name: row.programmeName, degreeType: row.degreeType }),
        value: row.studentCount,
      })),
  );

  constructor(
    service: StudentService,
    faculties: FacultyService,
    departments: DepartmentService,
    programmes: ProgrammeService,
  ) {
    this.faculties = toSignal(
      faculties.overviewRecords({ sortBy: 'name', sortDescending: false }).pipe(
        map((rows) => [
          { id: 0, label: 'All faculties' },
          ...rows.map((row) => ({ id: row.id, label: row.name })),
        ]),
        catchError(() => of(null)),
      ),
    );
    this.departmentRecords = toSignal(
      departments.list({ sortBy: 'name', sortDescending: false }).pipe(catchError(() => of(null))),
    );
    this.programmeRecords = toSignal(
      programmes.overviewProgrammeNames([]).pipe(catchError(() => of(null))),
    );
    const query = computed(() => ({
      ...(this.facultyId() ? { facultyId: this.facultyId() } : {}),
      ...(this.departmentId() ? { departmentId: this.departmentId() } : {}),
      ...(this.programmeId() ? { programmeId: this.programmeId() } : {}),
    }));
    this.result = toSignal(
      toObservable(query).pipe(
        switchMap((filters) =>
          service.overview(filters).pipe(
            catchError(() => of(null)),
            startWith(undefined),
          ),
        ),
      ),
    );
  }

  protected selectFaculty(id: number): void {
    this.facultyId.set(id);
    this.selectDepartment(0);
  }

  protected selectDepartment(id: number): void {
    this.departmentId.set(id);
    this.programmeId.set(0);
  }
}
