import { Component, DestroyRef, OnInit, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, of, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { FormField } from '../../../../../shared/components/form-field/form-field';
import { FacultyService } from '../../../faculties/services/faculty.service';
import { Department, DepartmentFields } from '../../models/department.model';
import { DepartmentService } from '../../services/department.service';

@Component({
  selector: 'app-department-editor',
  imports: [Alert, FormDrawer, FormField, ReactiveFormsModule],
  templateUrl: './department-editor.html',
  styleUrl: './department-editor.scss',
})
export class DepartmentEditor implements OnInit {
  readonly department = input.required<Department | null>();
  readonly facultyOptions = input<readonly { id: number; name: string }[]>();
  readonly opener = input<HTMLElement>();
  readonly focusFallback = input<HTMLElement>();
  readonly saved = output<void>();
  readonly dismissed = output<void>();
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');
  protected readonly faculties;
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)] }),
    code: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(10)] }),
    facultyId: new FormControl(0, { nonNullable: true, validators: [Validators.min(1)] }),
  });

  constructor(
    private readonly departments: DepartmentService,
    facultyService: FacultyService,
    private readonly destroyRef: DestroyRef,
  ) {
    this.faculties = toSignal(toObservable(this.facultyOptions).pipe(
      switchMap(options => options ? of(options) : facultyService.overviewRecords().pipe(catchError(() => of(null)))),
    ));
  }

  ngOnInit(): void {
    const record = this.department();
    if (record) this.form.reset({ name: record.name, code: record.code, facultyId: record.facultyId });
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) return;
    const record = this.department();
    const { name, code, facultyId } = this.form.getRawValue();
    const fields: DepartmentFields = { name: name.trim(), code: code.trim(), facultyId };
    this.saving.set(true);
    this.saveError.set('');
    const request = record ? this.departments.update(record.id, fields) : this.departments.create(fields);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit();
      },
      error: error => {
        this.saving.set(false);
        this.saveError.set(error.error?.detail ?? error.error?.title ??
          (record ? 'Could not update the department.' : 'Could not add the department.'));
      },
    });
  }
}
