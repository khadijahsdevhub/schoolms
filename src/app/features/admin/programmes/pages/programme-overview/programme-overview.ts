import { NgTemplateOutlet } from '@angular/common';
import { Component, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { CheckboxMultiSelect } from '../../../../../shared/components/checkbox-multi-select/checkbox-multi-select';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { MetricBars } from '../../../../../shared/components/metric-bars/metric-bars';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { DepartmentService } from '../../../departments/services/department.service';
import { programmeTitle } from '../../programme-title';
import { programmeViews } from '../../programme-views';
import { ProgrammeService } from '../../services/programme.service';

@Component({
  selector: 'app-programme-overview',
  imports: [Alert, CheckboxMultiSelect, LoadingState, MetricBars, NgTemplateOutlet, PageHeader, RouteTabs, SectionCard, StatCard, StatusBadge],
  templateUrl: './programme-overview.html',
  styleUrl: './programme-overview.scss',
})
export class ProgrammeOverview {
  protected readonly views = programmeViews;
  protected readonly departments;
  protected readonly selected = signal<readonly number[]>([]);
  protected readonly overview;
  protected readonly studentsByProgramme;

  constructor(programmes: ProgrammeService, departments: DepartmentService) {
    this.departments = toSignal(departments.list().pipe(catchError(() => of(null))));
    this.overview = toSignal(toObservable(this.selected).pipe(
      switchMap(ids => programmes.overview(ids).pipe(catchError(() => of(null)), startWith(undefined))),
    ));
    this.studentsByProgramme = toSignal(toObservable(this.overview).pipe(
      switchMap(overview => {
        if (!overview) return of(undefined);
        if (!overview.breakdown.length) return of([]);
        return programmes.overviewProgrammeNames(overview.scope.departmentIds).pipe(
          map(records => {
            const titles = new Map(records.map(programme => [programme.id, programmeTitle(programme)]));
            if (overview.breakdown.some(row => !titles.has(row.id))) return null;
            return overview.breakdown.map(row => ({ label: titles.get(row.id)!, value: row.studentCount }))
              .sort((left, right) => right.value - left.value || left.label.localeCompare(right.label));
          }),
          catchError(() => of(null)),
          startWith(undefined),
        );
      }),
    ));
  }
}
