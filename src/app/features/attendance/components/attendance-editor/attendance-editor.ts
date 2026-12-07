import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, input, output, signal, TemplateRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { Alert } from '../../../../shared/components/alert/alert';
import { DataTable, TableCellContext, TableColumn } from '../../../../shared/components/data-table/data-table';
import { FormDrawer } from '../../../../shared/components/form-drawer/form-drawer';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { campusTimeOffset, classSessionError } from '../../../class-sessions/class-session-display';
import { AttendanceRegister, AttendanceRowError, AttendanceService, MarkChange, MarkStatus, markStatuses, RegisterStudent } from '../../services/attendance.service';

interface Draft extends MarkChange {
  name: string;
  matricNumber: string;
}

const rowMessages: Record<string, string> = {
  StaleVersion: 'The saved mark has changed.',
  MarkAlreadyExists: 'Someone already recorded a mark.',
  StudentNotExpected: 'This student is outside the verified roster.',
  SessionNotStarted: 'The session has not started.',
  RosterUnknown: 'Historical eligibility is unavailable.',
  InvalidExpectedVersion: 'The mark version is invalid.',
  ExpectedVersionRequired: 'The mark version is missing.',
  InvalidStatus: 'Select Present, Absent, or Late.',
};

@Component({
  selector: 'app-attendance-editor',
  imports: [Alert, DataTable, DatePipe, FormDrawer, Pagination, ReactiveFormsModule],
  templateUrl: './attendance-editor.html',
  styleUrl: './attendance-editor.scss',
})
export class AttendanceEditor {
  readonly register = input.required<AttendanceRegister>();
  readonly result = input<AttendanceRegister | string>();
  readonly order = input.required<{ key: 'studentName' | 'matricNumber' | 'mark'; descending: boolean }>();
  readonly opener = input.required<HTMLElement>();
  readonly focusFallback = input.required<HTMLElement>();
  readonly dismissed = output<void>();
  readonly saved = output<void>();
  readonly reloadRequested = output<void>();
  readonly pageChange = output<number>();
  readonly sortSelected = output<keyof RegisterStudent>();
  readonly findStudent = output<string>();
  readonly locked = output<boolean>();
  protected readonly statuses = markStatuses;
  protected readonly offset = campusTimeOffset;
  protected readonly busy = signal(false);
  protected readonly uncertain = signal(false);
  protected readonly error = signal('');
  protected readonly drafts = signal(new Map<number, Draft>());
  protected readonly issues = signal<{ id: number; message: string; conflict: boolean }[]>([]);
  protected readonly hasConflicts = computed(() => this.issues().some(issue => issue.conflict));
  protected readonly rowKey = (row: RegisterStudent) => row.studentId;
  protected readonly current = computed(() => {
    const result = this.result();
    return typeof result === 'object' ? result : undefined;
  });
  protected readonly controls = computed(() => new Map(this.current()?.students.map(row => {
    const editable = this.canEdit(row);
    return [row.studentId, new FormControl({
      value: this.drafts().get(row.studentId)?.status ?? row.mark?.status ?? '',
      disabled: !editable,
    }, { nonNullable: true })];
  })));
  private pending?: { key: string; marks: MarkChange[] };

  constructor(private readonly attendance: AttendanceService, private readonly destroyRef: DestroyRef) {}

  protected columns(mark: TemplateRef<TableCellContext<RegisterStudent>>): readonly TableColumn<RegisterStudent>[] {
    return [
      { key: 'studentName', label: 'Student', rowHeader: true, sortable: true },
      { key: 'matricNumber', label: 'Matric number', sortable: true },
      { key: 'mark', label: 'Attendance', sortable: true, template: mark },
    ];
  }

  protected canEdit(row: RegisterStudent): boolean {
    const register = this.current();
    return !!row.mark || (register?.rosterState === 'verified' && row.eligibility === 'expected' &&
      Date.parse(register.session.startTime) <= Date.now());
  }

  protected conflictFor(id: number): boolean {
    return this.issues().some(issue => issue.id === id && issue.conflict);
  }

  protected change(row: RegisterStudent, value: string): void {
    if (this.busy() || this.uncertain() || !this.canEdit(row)) return;
    const previous = this.drafts().get(row.studentId);
    const conflicted = this.issues().some(issue => issue.id === row.studentId && issue.conflict);
    if (conflicted) return;
    const initialVersion = previous ? previous.expectedVersion : row.mark?.version ?? null;
    this.setDraft(row, value, initialVersion);
  }

  protected reconcile(row: RegisterStudent, keep: boolean): void {
    const draft = this.drafts().get(row.studentId);
    if (keep && (!draft || !this.canEdit(row))) return;
    this.setDraft(row, keep ? draft!.status : '', row.mark?.version ?? null);
  }

  protected discard(id: number): void {
    this.drafts.update(drafts => {
      const next = new Map(drafts);
      next.delete(id);
      return next;
    });
    this.issues.update(issues => issues.filter(issue => issue.id !== id));
  }

  protected dismiss(): void {
    if (!this.busy() && !this.uncertain()) this.dismissed.emit();
  }

  protected save(): void {
    if (this.busy() || this.hasConflicts() || !this.drafts().size || this.drafts().size > 500) return;
    const marks = Array.from(this.drafts().values(), ({ studentId, status, expectedVersion }) => ({ studentId, status, expectedVersion }));
    const submission = this.pending ?? { key: crypto.randomUUID(), marks };
    this.pending = submission;
    this.error.set('');
    this.busy.set(true);
    this.locked.emit(true);
    this.attendance.save(this.register().session.id, submission.marks, submission.key).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => {
        this.busy.set(false);
        this.locked.emit(this.uncertain());
      }),
    ).subscribe({
      next: () => {
        this.uncertain.set(false);
        this.saved.emit();
      },
      error: error => this.handleError(error, submission.marks),
    });
  }

  private setDraft(row: RegisterStudent, value: string, expectedVersion: string | null): void {
    const status = markStatuses.find(status => status === value);
    if (!status || (status === row.mark?.status && expectedVersion === row.mark.version)) {
      this.discard(row.studentId);
      return;
    }
    this.drafts.update(drafts => new Map(drafts).set(row.studentId, {
      studentId: row.studentId, name: row.studentName, matricNumber: row.matricNumber, expectedVersion, status,
    }));
    this.issues.update(issues => issues.filter(issue => issue.id !== row.studentId));
  }

  private handleError(error: unknown, marks: MarkChange[]): void {
    const status = error instanceof HttpErrorResponse ? error.status : 0;
    const uncertain = status === 0 || status === 408 || status >= 500;
    this.uncertain.set(uncertain);
    if (uncertain) {
      this.error.set('The save could not be confirmed. Retry to send the same changes with the same request key.');
      return;
    }

    this.pending = undefined;
    const rowErrors: AttendanceRowError[] = error instanceof HttpErrorResponse && Array.isArray(error.error?.rowErrors)
      ? error.error.rowErrors : [];
    const conflicts = status === 409;
    const affected = rowErrors.flatMap(row => {
      const id = row.studentId ?? marks[row.index]?.studentId;
      return id && this.drafts().has(id) ? [{
        id, message: rowMessages[row.code] ?? row.code, conflict: conflicts || row.code === 'StaleVersion' || row.code === 'MarkAlreadyExists',
      }] : [];
    });
    const issues = conflicts && !affected.length
      ? marks.map(mark => ({ id: mark.studentId, message: 'Review the latest saved mark.', conflict: true })) : affected;
    this.issues.set(issues);
    this.error.set(conflicts
      ? 'Attendance changed while you were editing. Review the latest mark for each affected student.'
      : classSessionError(error, 'Could not save attendance.'));
    if (this.hasConflicts()) this.reloadRequested.emit();
  }
}
