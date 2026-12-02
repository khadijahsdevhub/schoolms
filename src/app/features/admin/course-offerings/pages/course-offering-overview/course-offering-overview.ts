import { Component, computed, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, startWith, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { MetricBars } from '../../../../../shared/components/metric-bars/metric-bars';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';
import { AcademicSessionService } from '../../../academic-sessions/services/academic-session.service';
import { DepartmentService } from '../../../departments/services/department.service';
import { SemesterService } from '../../../semesters/services/semester.service';
import { courseOfferingTabs } from '../../course-offering-tabs';
import { CourseOfferingScope, CourseOfferingService } from '../../services/course-offering.service';

@Component({
  selector: 'app-course-offering-overview',
  imports: [Alert, LoadingState, MetricBars, PageHeader, RouteTabs, RouterLink, SectionCard, StatCard],
  templateUrl: './course-offering-overview.html',
  styleUrl: './course-offering-overview.scss',
})
export class CourseOfferingOverview {
  protected readonly scope = signal<CourseOfferingScope>({});
  protected readonly directoryScope = computed(() => ({ mode: 'all', ...this.scope() }));
  protected readonly semesters;
  protected readonly departments;
  protected readonly sessions;
  protected readonly visibleSemesters = computed(() => {
    const { academicSessionId } = this.scope();
    return (this.semesters() ?? []).filter(
      (semester) => !academicSessionId || semester.academicSessionId === academicSessionId,
    );
  });
  protected readonly tabs = computed(() =>
    courseOfferingTabs.map((tab) =>
      tab.label === 'Directory' ? { ...tab, queryParams: this.directoryScope() } : tab,
    ),
  );
  protected readonly overview;
  protected readonly offeringsByDepartment = computed(() => (this.overview()?.breakdown ?? [])
    .map(row => ({ label: row.departmentName, value: row.offeringCount })));
  protected readonly enrollmentsByDepartment = computed(() => (this.overview()?.breakdown ?? [])
    .map(row => ({ label: row.departmentName, value: row.activeEnrollmentCount })));
  private readonly reload = signal(0);

  constructor(offerings: CourseOfferingService, semesters: SemesterService, departments: DepartmentService,
    academicSessions: AcademicSessionService) {
    this.semesters = toSignal(semesters.list().pipe(catchError(() => of(null))));
    this.departments = toSignal(departments.list().pipe(catchError(() => of(null))));
    this.sessions = toSignal(academicSessions.list().pipe(catchError(() => of(null))));
    const request = computed(() => ({ scope: this.scope(), reload: this.reload() }));
    this.overview = toSignal(
      toObservable(request).pipe(
        switchMap(({ scope }) =>
          offerings
            .overview(scope)
            .pipe(
              catchError(() => of(null)),
              startWith(undefined),
            ),
        ),
      ),
    );
  }

  protected selectSession(value: string): void {
    const academicSessionId = value ? Number(value) : undefined;
    this.scope.update(scope => ({
      ...scope, academicSessionId,
      semesterId: !academicSessionId || this.semesters()?.some(semester =>
        semester.id === scope.semesterId && semester.academicSessionId === academicSessionId,
      ) ? scope.semesterId : undefined,
    }));
  }

  protected selectDepartment(value: string): void {
    this.scope.update(scope => ({ ...scope, departmentId: value ? Number(value) : undefined }));
  }

  protected selectSemester(value: string): void {
    this.scope.update((scope) => ({ ...scope, semesterId: value ? Number(value) : undefined }));
  }

  protected retry(): void {
    this.reload.update((value) => value + 1);
  }
}
