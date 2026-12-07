import { Component, DestroyRef, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, of } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { FormField } from '../../../../../shared/components/form-field/form-field';
import { DepartmentService } from '../../../departments/services/department.service';
import { IssuedTeacherInvitation, TeacherInvitationService } from '../../services/teacher-invitation.service';

@Component({
  selector: 'app-teacher-invite',
  imports: [Alert, FormDrawer, FormField, ReactiveFormsModule],
  templateUrl: './teacher-invite.html',
  styleUrl: './teacher-invite.scss',
})
export class TeacherInvite {
  readonly opener = input<HTMLElement>();
  readonly issued = output<IssuedTeacherInvitation>();
  readonly dismissed = output<void>();
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly departments;
  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email, Validators.maxLength(100)] }),
    departmentId: new FormControl(0, { nonNullable: true, validators: Validators.min(1) }),
    validityHours: new FormControl<number | null>(24, [Validators.required, Validators.min(1), Validators.max(168), Validators.pattern(/^\d+$/)]),
  });

  constructor(departments: DepartmentService, private readonly invitations: TeacherInvitationService,
    private readonly destroyRef: DestroyRef) {
    this.departments = toSignal(departments.list().pipe(catchError(() => of(null))));
  }

  protected save(): void {
    if (this.form.invalid || this.busy()) return;
    const { email, departmentId, validityHours } = this.form.getRawValue();
    if (validityHours === null || !this.departments()?.some(row => row.id === departmentId)) return;
    this.error.set('');
    this.busy.set(true);
    this.invitations.create({ email: email.trim(), departmentId, validityHours })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: result => { this.busy.set(false); this.issued.emit(result); },
        error: response => {
          this.busy.set(false);
          const validation = Object.values(response.error?.errors ?? {}).flat().join(' ');
          this.error.set(response.error?.detail || validation || response.error?.title || 'Could not create the invitation.');
        },
      });
  }
}
