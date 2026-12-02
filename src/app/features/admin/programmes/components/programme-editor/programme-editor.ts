import { Component, DestroyRef, OnInit, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { Alert } from '../../../../../shared/components/alert/alert';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { FormField } from '../../../../../shared/components/form-field/form-field';
import { Programme } from '../../models/programme.model';
import { programmeTitle } from '../../programme-title';
import { ProgrammeService } from '../../services/programme.service';

const degrees = { Undergraduate: 'B.Sc.', Postgraduate: 'M.Sc.', Doctorate: 'Ph.D.' };

@Component({
  selector: 'app-programme-editor',
  imports: [Alert, FormDrawer, FormField, ReactiveFormsModule],
  templateUrl: './programme-editor.html',
  styleUrl: './programme-editor.scss',
})
export class ProgrammeEditor implements OnInit {
  readonly programme = input.required<Programme | null>();
  readonly departments = input.required<readonly { id: number; name: string }[]>();
  readonly initialDepartment = input<number>();
  readonly opener = input<HTMLElement>();
  readonly focusFallback = input<HTMLElement>();
  readonly saved = output<void>();
  readonly dismissed = output<void>();
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly titleFor = programmeTitle;
  protected readonly degrees = degrees;
  protected readonly studyTypes = Object.keys(degrees) as (keyof typeof degrees)[];
  protected readonly form;

  constructor(
    builder: FormBuilder,
    private readonly programmes: ProgrammeService,
    private readonly destroyRef: DestroyRef,
  ) {
    this.form = builder.nonNullable.group({
      name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
      code: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(10)]],
      departmentId: [0, [Validators.required, Validators.min(1)]],
      studyType: builder.nonNullable.control<keyof typeof degrees>('Undergraduate', Validators.required),
      durationInYears: [4, [Validators.required, Validators.min(1), Validators.max(10), Validators.pattern(/^\d+$/)]],
      requiredCreditUnits: [0, [Validators.required, Validators.min(0), Validators.max(2147483647), Validators.pattern(/^\d+$/)]],
    });
  }

  ngOnInit(): void {
    const record = this.programme();
    if (record) {
      const { name, code, departmentId, studyType, durationInYears, requiredCreditUnits } = record;
      this.form.reset({ name, code, departmentId, studyType: studyType as keyof typeof degrees, durationInYears, requiredCreditUnits });
    } else {
      this.form.controls.departmentId.setValue(this.initialDepartment() ?? 0);
    }
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) return;
    const record = this.programme();
    const value = this.form.getRawValue();
    const degreeType = degrees[value.studyType];
    if (!degreeType) return;
    const fields = { ...value, degreeType, name: value.name.trim(), code: value.code.trim() };
    this.saving.set(true);
    this.error.set('');
    const request = record ? this.programmes.update(record.id, fields) : this.programmes.create(fields);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit();
      },
      error: error => {
        this.saving.set(false);
        this.error.set(error.error?.detail ?? error.error?.title ?? 'Could not save the programme.');
      },
    });
  }
}
