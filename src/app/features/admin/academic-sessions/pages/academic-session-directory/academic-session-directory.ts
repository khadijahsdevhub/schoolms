import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Router } from '@angular/router';
import { Component, DestroyRef, signal, TemplateRef } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, Observable, of, shareReplay, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { ConfirmDialog } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import { CheckboxMultiSelect } from '../../../../../shared/components/checkbox-multi-select/checkbox-multi-select';
import { DataTable, TableAction, TableActionEvent, TableCellContext, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { academicSessionTabs } from '../../academic-session-tabs';
import { AcademicSessionEditor } from '../../components/academic-session-editor/academic-session-editor';
import { academicPhase, academicToday, AcademicSession } from '../../models/academic-session.model';
import { AcademicSessionService, AcademicSessionSort } from '../../services/academic-session.service';

@Component({
  selector: 'app-academic-session-directory',
  imports: [AcademicSessionEditor, Alert, CheckboxMultiSelect, ConfirmDialog, DataTable, DatePipe, NgTemplateOutlet,
    PageHeader, Pagination, RouteTabs, SectionCard, StatusBadge],
  templateUrl: './academic-session-directory.html',
  styleUrl: './academic-session-directory.scss',
})
export class AcademicSessionDirectory {
  protected readonly tabs = academicSessionTabs;
  protected readonly phase = academicPhase;
  protected readonly rowKey = (row: AcademicSession) => row.id;
  protected readonly query = signal({
    page: 1, pageSize: 10, key: 'startDate' as AcademicSessionSort, descending: true, search: '', phaseIds: [] as readonly number[],
  });
  protected readonly phases = [
    { id: 1, name: 'In progress' }, { id: 2, name: 'Upcoming' }, { id: 3, name: 'Completed' },
  ];
  private filterRecords?: Observable<AcademicSession[]>;
  protected readonly result;
  protected readonly actions: readonly TableAction<AcademicSession>[] = [
    { id: 'view', label: 'View', icon: 'fa-solid fa-eye', iconOnly: true },
    { id: 'edit', label: 'Edit', icon: 'fa-solid fa-pen', iconOnly: true },
    { id: 'delete', label: 'Delete', icon: 'fa-solid fa-trash', iconOnly: true, danger: true },
  ];
  protected readonly editor = signal<{ session: AcademicSession | null; opener: HTMLElement } | null>(null);
  protected readonly pendingDelete = signal<AcademicSession | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal('');

  constructor(private readonly sessions: AcademicSessionService, private readonly destroyRef: DestroyRef,
    private readonly router: Router) {
    this.result = toSignal(toObservable(this.query).pipe(
      switchMap(query => (query.search.trim() || query.phaseIds.length
        ? this.filteredPage(query)
        : sessions.page(query.page, query.pageSize, query.key, query.descending))
        .pipe(catchError(() => of(null)), startWith(undefined))),
    ));
  }

  private filteredPage({ page, pageSize, key, descending, search, phaseIds }: ReturnType<typeof this.query>) {
    this.filterRecords ??= this.sessions.list().pipe(shareReplay({ bufferSize: 1, refCount: false }));
    return this.filterRecords.pipe(map(records => {
      const today = academicToday();
      const term = search.trim().toLowerCase();
      const selectedPhases = new Set(this.phases.filter(phase => phaseIds.includes(phase.id)).map(phase => phase.name));
      const matching = records
        .filter(record => record.name.toLowerCase().includes(term)
          && (!selectedPhases.size || selectedPhases.has(academicPhase(record, today).label)))
        .sort((a, b) => (descending ? -1 : 1) * a[key].localeCompare(b[key]) || a.id - b.id);
      return {
        page, pageSize, totalCount: matching.length, totalPages: Math.ceil(matching.length / pageSize),
        academicSessions: matching.slice((page - 1) * pageSize, page * pageSize),
      };
    }));
  }

  protected search(value: string): void {
    this.query.update(query => ({ ...query, page: 1, search: value }));
  }

  protected selectPhases(ids: readonly number[]): void {
    this.query.update(query => ({ ...query, page: 1, phaseIds: ids }));
  }

  protected onAction({ id, row, trigger }: TableActionEvent<AcademicSession>): void {
    if (id === 'view') void this.router.navigate(['/admin/academic-sessions', row.id]);
    if (id === 'edit') this.editor.set({ session: row, opener: trigger });
    if (id === 'delete') this.pendingDelete.set(row);
  }

  protected onSaved(): void {
    const editing = this.editor()?.session;
    this.editor.set(null);
    this.filterRecords = undefined;
    this.query.update(query => ({ ...query, page: editing ? query.page : 1 }));
  }

  protected deleteSession(): void {
    const session = this.pendingDelete();
    if (!session || this.deleting()) return;
    this.deleting.set(true);
    this.sessions.delete(session.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.filterRecords = undefined;
        const page = this.result();
        this.query.update(query => ({
          ...query,
          page: page?.academicSessions.length === 1 ? Math.max(1, query.page - 1) : query.page,
        }));
      },
      error: response => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.deleteError.set(response.error?.detail || response.error?.title || 'Could not delete the academic session.');
      },
    });
  }

  protected columns(
    start: TemplateRef<TableCellContext<AcademicSession>>,
    end: TemplateRef<TableCellContext<AcademicSession>>,
    phase: TemplateRef<TableCellContext<AcademicSession>>,
  ): readonly TableColumn<AcademicSession>[] {
    return [
      { key: 'name', label: 'Session', rowHeader: true, sortable: true, link: row => '/admin/academic-sessions/' + row.id },
      { key: 'startDate', label: 'Start date', sortable: true, template: start },
      { key: 'endDate', label: 'End date', sortable: true, template: end },
      { key: 'id', label: 'Phase', template: phase },
    ];
  }

  protected sort(key: keyof AcademicSession): void {
    if (key === 'id') return;
    this.query.update(query => ({ ...query, page: 1, key, descending: key === query.key && !query.descending }));
  }

  protected changePage(page: number): void {
    this.query.update(query => ({ ...query, page }));
  }
}
