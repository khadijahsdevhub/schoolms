import { Component, OnInit, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { FacultyFields } from '../../models/faculty.model';
import { Alert } from '../../../../../shared/components/alert/alert';
import { FormField } from '../../../../../shared/components/form-field/form-field';

@Component({
  selector: 'app-faculty-form',
  imports: [ReactiveFormsModule, Alert, FormField],
  templateUrl: './faculty-form.html',
  styleUrl: './faculty-form.scss',
})
export class FacultyForm implements OnInit {
  readonly formId = input.required<string>();
  readonly initialFields = input.required<FacultyFields | null>();
  readonly saving = input(false);
  readonly saveError = input('');
  readonly submitted = output<FacultyFields>();

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(10)],
    }),
  });

  ngOnInit(): void {
    const fields = this.initialFields();
    if (fields) this.form.setValue({ name: fields.name, code: fields.code });
  }

  protected save(): void {
    if (this.saving()) return;

    const { name, code } = this.form.getRawValue();
    const fields = { name: name.trim(), code: code.trim() };
    this.form.setValue(fields);
    this.form.markAllAsTouched();
    if (this.form.valid) this.submitted.emit(fields);
  }
}
