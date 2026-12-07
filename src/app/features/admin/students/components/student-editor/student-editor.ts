import { Component, DestroyRef, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Alert } from '../../../../../shared/components/alert/alert';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { FormField } from '../../../../../shared/components/form-field/form-field';
import { StudentDetailsResponse, studentLevels, studentName } from '../../models/student.model';
import { StudentService } from '../../services/student.service';
import { studentError } from '../../student-error';

@Component({
  selector: 'app-student-editor',
  imports: [Alert, FormDrawer, FormField, ReactiveFormsModule],
  templateUrl: './student-editor.html',
  styleUrl: './student-editor.scss',
})
export class StudentEditor implements OnInit {
  readonly student = input<StudentDetailsResponse>();
  readonly programmes = input<readonly { id: number; label: string }[]>([]);
  readonly initialProgramme = input<number>();
  readonly opener = input<HTMLElement>();
  readonly saved = output<StudentDetailsResponse>();
  readonly dismissed = output<void>();
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly nameFor = studentName;
  protected readonly currentYear = new Date().getUTCFullYear();
  protected readonly levels = studentLevels;
  protected readonly form = new FormGroup({
    firstName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(50)] }),
    lastName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(50)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email, Validators.maxLength(100)] }),
    phoneNumber: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(20)] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
    programmeId: new FormControl(0, { nonNullable: true, validators: Validators.min(1) }),
    admissionYear: new FormControl<number | null>(this.currentYear, [Validators.required, Validators.min(2000), Validators.max(this.currentYear), Validators.pattern(/^\d+$/)]),
    level: new FormControl(0, { nonNullable: true, validators: Validators.min(100) }),
  });

  constructor(private readonly service: StudentService, private readonly destroyRef: DestroyRef) {}

  ngOnInit(): void {
    const student = this.student();
    if (student) {
      this.form.patchValue({
        firstName: student.firstName, lastName: student.lastName, email: student.email, phoneNumber: student.phoneNumber ?? '',
      });
      const { password, programmeId, admissionYear, level } = this.form.controls;
      for (const control of [password, programmeId, admissionYear, level]) control.disable();
    } else {
      this.form.controls.programmeId.setValue(this.initialProgramme() ?? 0);
    }
  }

  protected save(): void {
    if (this.form.invalid || this.busy()) return;
    const { firstName, lastName, email, phoneNumber, password, programmeId, admissionYear, level } = this.form.getRawValue();
    const record = this.student();
    const profile = { firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), phoneNumber: phoneNumber.trim() };
    if (!record && (admissionYear === null || !this.levels.includes(level) || !this.programmes().some(row => row.id === programmeId))) return;
    this.busy.set(true);
    this.error.set('');
    const request = record ? this.service.updateProfile(record.id, profile)
      : this.service.register({ ...profile, password, programmeId, admissionYear: admissionYear!, level });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: student => {
        this.form.controls.password.reset();
        this.busy.set(false);
        this.saved.emit(student);
      },
      error: error => {
        this.busy.set(false);
        this.error.set(studentError(error, 'Could not save the student.'));
      },
    });
  }
}
