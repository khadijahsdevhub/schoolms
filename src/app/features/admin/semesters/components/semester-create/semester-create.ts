import { Component, DestroyRef, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Alert } from '../../../../../shared/components/alert/alert';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { FormField } from '../../../../../shared/components/form-field/form-field';
import { AcademicSession, currentAcademicSession } from '../../../academic-sessions/models/academic-session.model';
import { SemesterDetails, SemesterService } from '../../services/semester.service';

@Component({
  selector: 'app-semester-create',
  imports: [Alert, FormDrawer, FormField, ReactiveFormsModule],
  templateUrl: './semester-create.html',
  styleUrl: './semester-create.scss',
})
export class SemesterCreate implements OnInit {
  readonly sessions = input.required<readonly AcademicSession[]>();
  readonly initialSessionId = input<number>();
  readonly semester = input<SemesterDetails>();
  readonly opener = input<HTMLElement>();
  readonly focusFallback = input<HTMLElement>();
  readonly saved = output<SemesterDetails>();
  readonly dismissed = output<void>();
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly dates = [
    { key: 'startDate', label: 'Start date' },
    { key: 'endDate', label: 'End date' },
    { key: 'enrollmentStartDate', label: 'Enrollment opens' },
    { key: 'enrollmentEndDate', label: 'Enrollment closes' },
  ] as const;
  protected readonly form = new FormGroup({
    academicSessionId: new FormControl<number | null>(null, Validators.required),
    semesterPosition: new FormControl<1 | 2 | 0 | null>(null, Validators.required),
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(50)] }),
    startDate: new FormControl('', { nonNullable: true, validators: Validators.required }),
    endDate: new FormControl('', { nonNullable: true, validators: Validators.required }),
    enrollmentStartDate: new FormControl('', { nonNullable: true, validators: Validators.required }),
    enrollmentEndDate: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  constructor(private readonly semesters: SemesterService, private readonly destroyRef: DestroyRef) {}

  ngOnInit(): void {
    const record = this.semester();
    if (record) {
      this.form.patchValue({
        name: record.name, academicSessionId: record.academicSessionId,
        semesterPosition: record.semesterPosition === 1 || record.semesterPosition === 2 ? record.semesterPosition : 0,
      });
      for (const { key } of this.dates) this.form.controls[key].setValue(record[key]?.slice(0, 10) ?? '');
      return;
    }
    const sessions = this.sessions();
    const session = sessions.find(row => row.id === this.initialSessionId()) ?? currentAcademicSession(sessions);
    this.form.controls.academicSessionId.setValue(session?.id ?? null);
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) return;
    const { name, academicSessionId, semesterPosition, startDate, endDate, enrollmentStartDate, enrollmentEndDate } = this.form.getRawValue();
    const session = this.sessions().find(row => row.id === academicSessionId);
    if (!session) return;
    if (name.trim().length < 3) {
      this.error.set('Enter a semester name with at least three characters.');
      return;
    }
    if (startDate >= endDate || enrollmentStartDate >= enrollmentEndDate || enrollmentEndDate > endDate) {
      this.error.set('Each start date must precede its end date, and enrollment must close by the semester end date.');
      return;
    }
    if (startDate < session.startDate.slice(0, 10) || endDate > session.endDate.slice(0, 10)) {
      this.error.set('Semester dates must fall within the selected academic session.');
      return;
    }
    this.error.set('');
    this.saving.set(true);
    const record = this.semester();
    const utc = (date: string, previous?: string) => {
      if (previous?.slice(0, 10) === date) {
        const timestamp = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(previous) ? previous : previous + 'Z');
        if (Number.isFinite(timestamp)) return new Date(timestamp).toISOString();
      }
      return date + 'T00:00:00Z';
    };
    const fields = {
      name: name.trim(), academicSessionId: session.id, semesterPosition: semesterPosition || null,
      startDate: utc(startDate, record?.startDate), endDate: utc(endDate, record?.endDate),
      enrollmentStartDate: utc(enrollmentStartDate, record?.enrollmentStartDate),
      enrollmentEndDate: utc(enrollmentEndDate, record?.enrollmentEndDate),
    };
    (record ? this.semesters.update(record.id, fields) : this.semesters.create(fields))
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: semester => { this.saving.set(false); this.saved.emit(semester); },
      error: response => {
        this.saving.set(false);
        const validation = Object.values(response.error?.errors ?? {}).flat().join(' ');
        this.error.set(response.error?.detail || validation || response.error?.title || 'Could not save the semester.');
      },
    });
  }
}
