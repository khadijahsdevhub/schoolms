import { Component, computed, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, catchError, map, of, startWith, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { ProgrammeCurriculum } from '../../components/programme-curriculum/programme-curriculum';
import { DepartmentService } from '../../../departments/services/department.service';
import { ProgrammeStudents } from '../../components/programme-students/programme-students';
import { ProgrammeEditor } from '../../components/programme-editor/programme-editor';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { MetricBars } from '../../../../../shared/components/metric-bars/metric-bars';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';
import { programmeTitle } from '../../programme-title';
import { ProgrammeService } from '../../services/programme.service';

@Component({
  selector: 'app-programme-details',
  imports: [Alert, ProgrammeCurriculum, ProgrammeEditor, ProgrammeStudents, LoadingState, MetricBars, PageHeader, RouterLink, RouteTabs, SectionCard, StatCard, StatusBadge],
  templateUrl: './programme-details.html',
  styleUrl: './programme-details.scss',
})
export class ProgrammeDetails {
  private readonly reload = new Subject<void>();
  protected readonly editing = signal(false);
  protected readonly departments;
  protected editOpener?: HTMLElement;
  protected readonly titleFor = programmeTitle;
  protected readonly result;
  protected readonly view;
  protected readonly studentsByLevel = computed(() => {
    const programme = this.result();
    if (!programme || typeof programme !== 'object') return [];
    return [...(programme.studentCountsByLevel ?? [])]
      .sort((left, right) => left.level - right.level)
      .map(row => ({ label: `${row.level} Level`, value: row.studentCount }));
  });

  protected views(id: number) {
    const link = '/admin/programmes/' + id;
    return [
      { label: 'Overview', link },
      { label: 'Curriculum', link, queryParams: { view: 'curriculum' } },
      { label: 'Students', link, queryParams: { view: 'students' } },
    ];
  }

  constructor(route: ActivatedRoute, programmes: ProgrammeService, departments: DepartmentService) {
    this.departments = toSignal(toObservable(this.editing).pipe(
      switchMap(editing => editing ? departments.list().pipe(catchError(() => of(null))) : of(undefined)),
    ));
    this.view = toSignal(route.queryParamMap.pipe(map(params => params.get('view'))));
    this.result = toSignal(route.paramMap.pipe(
      switchMap(params => {
        this.editing.set(false);
        const id = Number(params.get('id'));
        if (!Number.isInteger(id) || id < 1 || id > 2147483647) return of('not-found' as const);
        return this.reload.pipe(startWith(undefined), switchMap(() => programmes.getById(id).pipe(
          catchError(error => of(error.status === 404 ? 'not-found' as const : 'error' as const)),
        )), startWith(undefined));
      }),
    ));
  }

  protected openEditor(trigger: HTMLElement): void {
    this.editOpener = trigger;
    this.editing.set(true);
  }

  protected onSaved(): void {
    this.editing.set(false);
    this.refreshDetails();
  }

  protected refreshDetails(): void {
    this.reload.next();
  }
}
