import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, signal, TemplateRef } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, shareReplay, startWith, switchMap, tap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { ConfirmDialog } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import { DataTable, TableAction, TableActionEvent, TableCellContext, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { academicToday } from '../../../academic-sessions/models/academic-session.model';
import { AcademicSessionService } from '../../../academic-sessions/services/academic-session.service';
import { SemesterCreate } from '../../components/semester-create/semester-create';
import { enrollmentPhase, semesterViews } from '../../semester-views';
import { SemesterDetails, SemesterService, SemesterSort } from '../../services/semester.service';

@Component({
  selector: 'app-semester-directory',
  imports: [Alert, ConfirmDialog, DataTable, DatePipe, PageHeader, Pagination, RouteTabs, SectionCard, SemesterCreate, StatusBadge],
  templateUrl: './semester-directory.html',
  styleUrl: './semester-directory.scss',
})
export class SemesterDirectory {
  protected readonly tabs = semesterViews;
  protected readonly sessions;
  protected readonly sessionId;
  protected readonly enrollmentPhase = enrollmentPhase;
  protected readonly rowKey = (row: SemesterDetails) => row.id;
  protected readonly query = signal({
    page: 1, pageSize: 10, key: 'startDate' as SemesterSort, descending: true, enrollment: '',
  });
  protected readonly result;
  protected readonly editor = signal<{ semester?: SemesterDetails; opener: HTMLElement } | null>(null);
  protected readonly pendingDelete = signal<SemesterDetails | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal('');
  protected readonly actions: readonly TableAction<SemesterDetails>[] = [
    { id: 'view', label: 'View', icon: 'fa-solid fa-eye', iconOnly: true },
    { id: 'edit', label: 'Edit', icon: 'fa-solid fa-pen', iconOnly: true, disabled: () => !this.sessions()?.length },
    { id: 'delete', label: 'Delete', icon: 'fa-solid fa-trash', iconOnly: true, danger: true },
  ];
  private readonly revision = signal(0);

  constructor(private readonly route: ActivatedRoute, private readonly router: Router,
    sessions: AcademicSessionService, private readonly semesters: SemesterService, private readonly destroyRef: DestroyRef) {
    this.sessionId = toSignal(route.queryParamMap.pipe(map(params => {
      const id = Number(params.get('academicSessionId'));
      return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : undefined;
    }), distinctUntilChanged(), tap(() => this.changePage(1))));
    this.sessions = toSignal(sessions.list().pipe(catchError(() => of(null))));
    const scopedList = computed(() => {
      this.revision();
      const id = this.sessionId();
      return semesters.list(id).pipe(shareReplay({ bufferSize: 1, refCount: false }));
    });
    const request = computed(() => ({ ...this.query(), sessionId: this.sessionId(), revision: this.revision() }));
    this.result = toSignal(toObservable(request).pipe(switchMap(({ page, pageSize, key, descending, enrollment, sessionId }) => {
      const data = enrollment ? scopedList().pipe(map(rows => {
        const today = academicToday();
        const matches = rows.filter(row => enrollmentPhase(row, today) === enrollment)
          .sort((a, b) => (descending ? -1 : 1) * a[key].localeCompare(b[key]) || a.id - b.id);
        return {
          page, pageSize, totalCount: matches.length, totalPages: Math.ceil(matches.length / pageSize),
          semesters: matches.slice((page - 1) * pageSize, page * pageSize),
        };
      })) : semesters.page(page, pageSize, sessionId, key, descending);
      return data.pipe(catchError(() => of(null)), startWith(undefined));
    })));
  }

  protected onSaved(): void {
    this.editor.set(null);
    this.changePage(1);
    this.revision.update(value => value + 1);
  }

  protected onAction({ id, row, trigger }: TableActionEvent<SemesterDetails>): void {
    if (id === 'view') void this.router.navigate(['/admin/semesters', row.id]);
    if (id === 'edit') this.editor.set({ semester: row, opener: trigger });
    if (id === 'delete') this.pendingDelete.set(row);
  }

  protected deleteSemester(): void {
    const semester = this.pendingDelete();
    if (!semester || this.deleting()) return;
    this.deleting.set(true);
    this.semesters.delete(semester.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        const page = this.result();
        if (page?.semesters.length === 1) this.changePage(Math.max(1, page.page - 1));
        this.revision.update(value => value + 1);
      },
      error: response => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.deleteError.set(response.error?.detail || response.error?.title || 'Could not delete the semester.');
      },
    });
  }

  protected columns(teaching: TemplateRef<TableCellContext<SemesterDetails>>,
    enrollment: TemplateRef<TableCellContext<SemesterDetails>>): readonly TableColumn<SemesterDetails>[] {
    return [
      { key: 'name', label: 'Semester', rowHeader: true, sortable: true, link: row => '/admin/semesters/' + row.id },
      { key: 'academicSessionName', label: 'Academic session', link: row => '/admin/academic-sessions/' + row.academicSessionId },
      { key: 'startDate', label: 'Teaching dates', sortable: true, template: teaching },
      { key: 'enrollmentStartDate', label: 'Enrollment window', sortable: true, template: enrollment },
    ];
  }

  protected selectSession(value: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { academicSessionId: value || null } });
  }

  protected selectEnrollment(enrollment: string): void {
    this.query.update(query => ({ ...query, enrollment, page: 1 }));
  }

  protected sort(key: keyof SemesterDetails): void {
    if (key !== 'name' && key !== 'startDate' && key !== 'enrollmentStartDate') return;
    this.query.update(query => ({ ...query, page: 1, key, descending: key === query.key && !query.descending }));
  }

  protected changePage(page: number): void {
    this.query.update(query => ({ ...query, page }));
  }
}
