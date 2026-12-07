import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, signal, TemplateRef } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap, tap } from 'rxjs';
import { Alert } from '../../../../shared/components/alert/alert';
import { DataTable, TableCellContext, TableColumn } from '../../../../shared/components/data-table/data-table';
import { LoadingState } from '../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { SectionCard } from '../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { campusTimeOffset, classSessionError } from '../../../class-sessions/class-session-display';
import { AttendanceEditor } from '../../components/attendance-editor/attendance-editor';
import { AttendanceRegister, AttendanceService, markStatuses, RegisterQuery, RegisterSort, RegisterStudent } from '../../services/attendance.service';

@Component({
  selector: 'app-session-attendance',
  imports: [Alert, AttendanceEditor, DataTable, DatePipe, LoadingState, NgTemplateOutlet, PageHeader, Pagination, ReactiveFormsModule, RouterLink, SectionCard, StatCard, StatusBadge],
  templateUrl: './session-attendance.html',
  styleUrl: './session-attendance.scss',
})
export class SessionAttendance {
  protected readonly offset = campusTimeOffset;
  protected readonly page = signal(1);
  protected readonly order = signal<{ key: RegisterSort; descending: boolean }>({ key: 'studentName', descending: false });
  protected readonly editor = signal<HTMLElement | undefined>(undefined);
  protected readonly editorLocked = signal(false);
  protected readonly refreshed = signal(false);
  protected readonly latest = signal<AttendanceRegister | undefined>(undefined);
  protected readonly rowKey = (row: RegisterStudent) => row.studentId;
  protected readonly statuses = [...markStatuses, 'Unmarked'] as const;
  protected readonly filters = new FormGroup({
    searchTerm: new FormControl('', { nonNullable: true }),
    markStatus: new FormControl<NonNullable<RegisterQuery['markStatus']> | ''>('', { nonNullable: true }),
  });
  protected readonly result;
  protected readonly back;
  private readonly applied = signal<Pick<RegisterQuery, 'markStatus' | 'searchTerm'>>({});
  private readonly reload = signal(0);

  constructor(route: ActivatedRoute, attendance: AttendanceService) {
    const id = toSignal(route.paramMap.pipe(
      map(params => Number(params.get('id'))),
      distinctUntilChanged(),
      tap(() => {
        this.page.set(1);
        this.editor.set(undefined);
        this.editorLocked.set(false);
        this.refreshed.set(false);
        this.latest.set(undefined);
      }),
    ), { initialValue: 0 });
    const params = toSignal(route.queryParamMap, { requireSync: true });
    this.back = computed(() => {
      const source = params().get('source');
      const queryParams = Object.fromEntries(['semesterId', 'courseOfferingId', 'from', 'through', 'coverage', 'page', 'order']
        .map(key => [key, params().get(key)]).filter(([, value]) => value !== null));
      if (source === 'class-session') return { path: ['/admin/class-sessions', id()], label: 'Class session details', queryParams: {} };
      if (source === 'overview') return { path: ['/admin/attendance'], label: 'Attendance overview', queryParams };
      return { path: ['/admin/attendance/directory'], label: 'Attendance directory', queryParams };
    });
    const query = computed(() => ({ id: id(), revision: this.reload(), params: {
      ...this.applied(), page: this.page(), sortBy: this.order().key, sortDescending: this.order().descending,
    } }));
    this.result = toSignal(toObservable(query).pipe(switchMap(({ id, params }) =>
      Number.isInteger(id) && id > 0 && id <= 2147483647
        ? attendance.register(id, params).pipe(
          tap(data => {
            this.latest.set(data);
            if (params.page > 1 && params.page > Math.max(1, data.totalPages)) this.page.set(Math.max(1, data.totalPages));
          }),
          catchError(error => of(classSessionError(error, error.status === 404 ? 'Session not found.' : 'Could not load the attendance register.'))),
          startWith(undefined),
        ) : of('Session not found.'),
    )));
  }

  protected refresh(): void {
    this.reload.update(value => value + 1);
  }

  protected closeEditor(saved = false): void {
    this.editor.set(undefined);
    this.editorLocked.set(false);
    if (saved) {
      this.refreshed.set(true);
      this.refresh();
    }
  }

  protected apply(): void {
    const { searchTerm, markStatus } = this.filters.getRawValue();
    this.page.set(1);
    this.applied.set({
      ...(searchTerm.trim() ? { searchTerm: searchTerm.trim() } : {}),
      ...(markStatus ? { markStatus } : {}),
    });
  }

  protected findStudent(matricNumber: string): void {
    this.filters.setValue({ searchTerm: matricNumber, markStatus: '' });
    this.apply();
  }

  protected sort(key: keyof RegisterStudent): void {
    if (this.editorLocked()) return;
    const sortBy = key === 'mark' ? 'status' : key;
    if (sortBy !== 'studentName' && sortBy !== 'matricNumber' && sortBy !== 'status') return;
    this.order.update(order => ({ key: sortBy, descending: order.key === sortBy && !order.descending }));
    this.page.set(1);
  }

  protected readonly tableOrder = computed(() => {
    const { key, descending } = this.order();
    return { key: key === 'status' ? 'mark' as const : key, descending };
  });

  protected columns(status: TemplateRef<TableCellContext<RegisterStudent>>): readonly TableColumn<RegisterStudent>[] {
    return [
      { key: 'matricNumber', label: 'Matric number', sortable: true },
      { key: 'studentName', label: 'Student', rowHeader: true, sortable: true },
      { key: 'mark', label: 'Status', template: status, sortable: true },
    ];
  }
}
