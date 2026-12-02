import { NgTemplateOutlet } from '@angular/common';
import { Component, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { CheckboxMultiSelect } from '../../../../../shared/components/checkbox-multi-select/checkbox-multi-select';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { MetricBars } from '../../../../../shared/components/metric-bars/metric-bars';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { FacultyService } from '../../../faculties/services/faculty.service';
import { createOverviewRequest, overviewBars } from '../../../overview/overview-request';
import { departmentViews } from '../../department-views';
import { DepartmentService } from '../../services/department.service';

@Component({
  selector: 'app-department-overview',
  imports: [NgTemplateOutlet, Alert, CheckboxMultiSelect, LoadingState, MetricBars, PageHeader, RouteTabs, SectionCard, StatCard, StatusBadge],
  templateUrl: './department-overview.html',
  styleUrl: './department-overview.scss',
})
export class DepartmentOverview {
  protected readonly views = departmentViews;
  protected readonly facultyOptions;
  protected readonly overview;
  protected readonly students = computed(() => this.chart('studentCount'));
  protected readonly instructors = computed(() => this.chart('teacherCount'));

  constructor(departments: DepartmentService, faculties: FacultyService) {
    this.facultyOptions = toSignal(faculties.overviewRecords().pipe(catchError(() => of(null))));
    this.overview = createOverviewRequest('departments', ids => departments.overview(ids));
  }

  private chart(metric: 'studentCount' | 'teacherCount') {
    const state = this.overview.state();
    if (state.status !== 'ready') return [];
    const rows = state.response.breakdown;
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    for (const row of rows) {
      if (seen.has(row.name)) duplicates.add(row.name);
      seen.add(row.name);
    }
    return overviewBars(rows, metric, row => duplicates.has(row.name)
      ? `${row.name} (${row.facultyName})` : row.name);
  }
}
