import { Component, DestroyRef, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Alert } from '../../../../../shared/components/alert/alert';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { FormField } from '../../../../../shared/components/form-field/form-field';
import { AcademicSession } from '../../models/academic-session.model';
import { AcademicSessionService } from '../../services/academic-session.service';

@Component({
  selector: 'app-academic-session-editor',
  imports: [Alert, FormDrawer, FormField, ReactiveFormsModule],
  templateUrl: './academic-session-editor.html',
  styleUrl: './academic-session-editor.scss',
})
export class AcademicSessionEditor implements OnInit {
  readonly session = input.required<AcademicSession | null>();
  readonly opener = input<HTMLElement>();
  readonly focusFallback = input<HTMLElement>();
  readonly saved = output<AcademicSession>();
  readonly dismissed = output<void>();
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d{4}\/\d{4}$/)] }),
    startDate: new FormControl('', { nonNullable: true, validators: Validators.required }),
    endDate: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  constructor(private readonly sessions: AcademicSessionService, private readonly destroyRef: DestroyRef) {}

  ngOnInit(): void {
    const session = this.session();
    if (session) this.form.setValue({
      name: session.name, startDate: session.startDate.slice(0, 10), endDate: session.endDate.slice(0, 10),
    });
  }

  protected save(): void {
    if (this.saving() || this.form.invalid) return;
    const { name, startDate, endDate } = this.form.getRawValue();
    const [startYear, endYear] = name.split('/');
    if (Number(startYear) < 1 || Number(endYear) !== Number(startYear) + 1) {
      this.error.set('Enter consecutive years, for example 2026/2027.');
      return;
    }
    if (startDate >= endDate || !startDate.startsWith(startYear + '-') || !endDate.startsWith(endYear + '-')) {
      this.error.set('The start date must precede the end date, and both dates must match the years in the session name.');
      return;
    }
    const session = this.session();
    const fields = {
      name,
      startDate: session?.startDate.slice(0, 10) === startDate ? session.startDate : startDate + 'T00:00:00Z',
      endDate: session?.endDate.slice(0, 10) === endDate ? session.endDate : endDate + 'T00:00:00Z',
    };
    this.saving.set(true);
    this.error.set('');
    (session ? this.sessions.update(session.id, fields) : this.sessions.create(fields))
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: record => { this.saving.set(false); this.saved.emit(record); },
        error: response => {
          this.saving.set(false);
          const validation = Object.values(response.error?.errors ?? {}).flat().join(' ');
          this.error.set(response.error?.detail || validation || response.error?.title || 'Could not save the academic session.');
        },
      });
  }
}
