import { formatDate } from '@angular/common';
import { Component, DestroyRef, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { Alert } from '../../../../shared/components/alert/alert';
import { FormDrawer } from '../../../../shared/components/form-drawer/form-drawer';
import { FormField } from '../../../../shared/components/form-field/form-field';
import { campusTimeOffset, campusTimeToUtc, classSessionError } from '../../class-session-display';
import { ClassSession, ClassSessionService } from '../../services/class-session.service';

@Component({
  selector: 'app-class-session-editor',
  imports: [Alert, FormDrawer, FormField, ReactiveFormsModule],
  templateUrl: './class-session-editor.html',
  styleUrl: './class-session-editor.scss',
})
export class ClassSessionEditor implements OnInit {
  readonly offeringId = input.required<number>();
  readonly offeringLabel = input.required<string>();
  readonly session = input<ClassSession>();
  readonly opener = input<HTMLElement>();
  readonly saved = output<ClassSession>();
  readonly dismissed = output<void>();
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly form = new FormGroup({
    topic: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(200)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(500)] }),
    start: new FormControl('', { nonNullable: true, validators: Validators.required }),
    end: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  constructor(private readonly sessions: ClassSessionService, private readonly destroyRef: DestroyRef) {}

  ngOnInit(): void {
    const session = this.session();
    if (!session) return;
    this.form.setValue({
      topic: session.topic, description: session.description,
      start: formatDate(session.startTime, "yyyy-MM-dd'T'HH:mm:ss", 'en', campusTimeOffset),
      end: formatDate(session.endTime, "yyyy-MM-dd'T'HH:mm:ss", 'en', campusTimeOffset),
    });
  }

  protected save(): void {
    if (this.form.invalid || this.busy()) return;
    const { topic, description, start, end } = this.form.getRawValue();
    if (!topic.trim() || !description.trim()) {
      this.error.set('Enter a topic and description.');
      return;
    }
    const startTimestamp = Date.parse(start + '+01:00');
    const endTimestamp = Date.parse(end + '+01:00');
    if (!Number.isFinite(startTimestamp) || !Number.isFinite(endTimestamp) || endTimestamp <= startTimestamp) {
      this.error.set('End time must be after start time.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.sessions.save({
      courseOfferingId: this.offeringId(), topic: topic.trim(), description: description.trim(),
      startTime: campusTimeToUtc(start), endTime: campusTimeToUtc(end),
    }, this.session()?.id).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
      next: session => this.saved.emit(session),
      error: error => this.error.set(classSessionError(error, 'Could not save the class session.')),
    });
  }
}
