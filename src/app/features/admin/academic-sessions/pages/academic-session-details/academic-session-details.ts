import { DatePipe } from '@angular/common';
import { Component, computed, signal, TemplateRef } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableCellContext, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { SemesterService, SemesterSummary } from '../../../semesters/services/semester.service';
import { AcademicSessionEditor } from '../../components/academic-session-editor/academic-session-editor';
import { academicPhase, AcademicSession } from '../../models/academic-session.model';
import { AcademicSessionService } from '../../services/academic-session.service';

@Component({
  selector: 'app-academic-session-details',
  imports: [AcademicSessionEditor, Alert, DataTable, DatePipe, LoadingState, PageHeader, RouteTabs, RouterLink, SectionCard, StatusBadge],
  templateUrl: './academic-session-details.html',
  styleUrl: './academic-session-details.scss',
})
export class AcademicSessionDetails {
  protected readonly phase = academicPhase;
  protected readonly result;
  protected readonly semesters;
  protected readonly showSemesters;
  protected readonly semesterKey = (row: SemesterSummary) => row.id;
  protected readonly editOpener = signal<HTMLElement | undefined>(undefined);
  private readonly savedSession = signal<AcademicSession | undefined>(undefined);

  constructor(route: ActivatedRoute, sessions: AcademicSessionService, semesters: SemesterService) {
    this.showSemesters = toSignal(route.queryParamMap.pipe(map(params => params.get('view') === 'semesters')));
    const loaded = toSignal(route.paramMap.pipe(
      map(params => Number(params.get('id'))),
      distinctUntilChanged(),
      switchMap(id => {
        this.editOpener.set(undefined);
        this.savedSession.set(undefined);
        return Number.isInteger(id) && id > 0 && id <= 2147483647
          ? sessions.getById(id).pipe(
          catchError(error => of(error.status === 404 ? 'not-found' as const : 'error' as const)),
          startWith(undefined),
        )
          : of('not-found' as const);
      }),
    ));
    this.result = computed(() => this.savedSession() ?? loaded());
    this.semesters = toSignal(toObservable(loaded).pipe(
      switchMap(session => session && typeof session !== 'string'
        ? semesters.list(session.id).pipe(
          map(rows => [...rows].sort((a, b) => a.startDate.localeCompare(b.startDate))),
          catchError(() => of(null)), startWith(undefined),
        )
        : of(undefined)),
    ));
  }

  protected onSaved(record: AcademicSession): void {
    this.savedSession.set(record);
    this.editOpener.set(undefined);
  }

  protected tabs(id: number) {
    const link = '/admin/academic-sessions/' + id;
    return [{ label: 'Overview', link }, { label: 'Semesters', link, queryParams: { view: 'semesters' } }];
  }

  protected columns(
    start: TemplateRef<TableCellContext<SemesterSummary>>,
    end: TemplateRef<TableCellContext<SemesterSummary>>,
    phase: TemplateRef<TableCellContext<SemesterSummary>>,
  ): readonly TableColumn<SemesterSummary>[] {
    return [
      { key: 'name', label: 'Semester', rowHeader: true, link: row => '/admin/semesters/' + row.id },
      { key: 'startDate', label: 'Start date', template: start },
      { key: 'endDate', label: 'End date', template: end },
      { key: 'id', label: 'Phase', template: phase },
    ];
  }
}
