import { Component, computed, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, catchError, map, of, startWith, switchMap } from 'rxjs';

import { AuthService } from '../../../../../core/auth/auth.service';
import { UserRole } from '../../../../../core/auth/user-role';
import { Alert } from '../../../../../shared/components/alert/alert';
import { EmptyState } from '../../../../../shared/components/empty-state/empty-state';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { DepartmentProgrammeCurriculum } from '../../components/department-programme-curriculum/department-programme-curriculum';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { MetricBars } from '../../../../../shared/components/metric-bars/metric-bars';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';
import { CourseService } from '../../../courses/services/course.service';
import { programmeTitle } from '../../../programmes/programme-title';
import { DepartmentEditor } from '../../components/department-editor/department-editor';
import { DepartmentService } from '../../services/department.service';

@Component({
  selector: 'app-department-details',
  imports: [Alert, DepartmentProgrammeCurriculum, DepartmentEditor, EmptyState, LoadingState, MetricBars, PageHeader, RouterLink, SectionCard, StatCard, StatusBadge],
  templateUrl: './department-details.html',
  styleUrl: './department-details.scss',
})
export class DepartmentDetails {
  protected readonly titleFor = programmeTitle;
  private readonly result;
  private readonly reload = new Subject<void>();
  protected readonly editing = signal(false);
  protected editOpener?: HTMLButtonElement;
  protected readonly courses;
  protected readonly catalogueOpen = signal(false);
  protected readonly openProgrammes = signal<ReadonlySet<number>>(new Set());
  protected readonly catalogueProgrammes = computed(() =>
    (this.department()?.programmes ?? []).map(programme => ({
      id: programme.id,
      name: programmeTitle(programme),
    })),
  );
  protected readonly catalogueDepartmentId = computed(() => this.isAdmin() ? this.department()?.id : undefined);
  protected readonly department = computed(() => {
    const result = this.result();
    return typeof result === 'object' ? result : undefined;
  });
  protected readonly loading = computed(() => this.result() === undefined);
  protected readonly notFound = computed(() => this.result() === 'not-found');
  protected readonly isAdmin = computed(() => this.auth.currentUser()?.role === UserRole.SchoolAdmin);
  protected readonly studentsByProgramme = computed(() =>
    this.department()?.programmes?.map(programme => ({
      label: programmeTitle(programme), value: programme.studentCount,
    })) ?? [],
  );
  constructor(
    route: ActivatedRoute,
    departments: DepartmentService,
    private readonly auth: AuthService,
    courses: CourseService,
  ) {
    this.result = toSignal(route.paramMap.pipe(
      switchMap(params => {
        this.editing.set(false);
        const id = Number(params.get('id'));
        if (!Number.isInteger(id) || id < 1 || id > 2147483647) return of('not-found' as const);
        return this.reload.pipe(
          startWith(undefined),
          switchMap(() => departments.getById(id).pipe(
            catchError(error => of(error.status === 404 ? 'not-found' as const : 'error' as const)),
            startWith(undefined),
          )),
        );
      }),
    ));
    this.courses = toSignal(toObservable(this.catalogueDepartmentId).pipe(
      switchMap(id => {
        this.catalogueOpen.set(false);
        this.openProgrammes.set(new Set());
        return id === undefined ? of(undefined) : courses.listByDepartment(id).pipe(
          catchError(() => of(null)), startWith(undefined),
        );
      }),
    ));
  }

  protected toggleCatalogue(): void {
    this.catalogueOpen.update(open => !open);
    this.openProgrammes.set(new Set());
  }

  protected cataloguePanelToggled(id: number, open: boolean): void {
    this.openProgrammes.update(current => {
      if (current.has(id) === open) return current;
      const next = new Set(current);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  protected openEditor(opener: HTMLButtonElement): void {
    this.editOpener = opener;
    this.editing.set(true);
  }

  protected onSaved(): void {
    this.editing.set(false);
    this.reload.next();
  }

}
