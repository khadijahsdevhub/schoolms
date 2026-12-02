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
import { createOverviewRequest, overviewBars } from '../../../overview/overview-request';
import { facultyViews } from '../../faculty-views';
import { FacultyService } from '../../services/faculty.service';

@Component({
  selector: 'app-faculty-overview',
  imports: [NgTemplateOutlet, Alert, CheckboxMultiSelect, LoadingState, MetricBars, PageHeader, RouteTabs, SectionCard, StatCard, StatusBadge],
  templateUrl: './faculty-overview.html',
  styleUrl: './faculty-overview.scss',
})
export class FacultyOverview {
  protected readonly views = facultyViews;
  protected readonly facultyOptions;
  protected readonly overview;
  protected readonly students = computed(() => this.chart('studentCount'));
  protected readonly instructors = computed(() => this.chart('teacherCount'));

  constructor(faculties: FacultyService) {
    this.facultyOptions = toSignal(faculties.overviewRecords().pipe(catchError(() => of(null))));
    this.overview = createOverviewRequest('faculties', ids => faculties.overview(ids));
  }

  private chart(metric: 'studentCount' | 'teacherCount') {
    const state = this.overview.state();
    if (state.status !== 'ready') return [];
    const rows = state.response.breakdown;
    return overviewBars(rows, metric, row => row.name.replace(/^Faculty\s+of\s+/i, ''));
  }
}
