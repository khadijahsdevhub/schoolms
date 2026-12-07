import { Component, DestroyRef, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, of } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { FormField } from '../../../../../shared/components/form-field/form-field';
import { DepartmentService } from '../../../departments/services/department.service';
import { TeacherProfile, TeacherService } from '../../services/teacher.service';

@Component({
  selector: 'app-teacher-editor',
  imports: [Alert, FormDrawer, FormField, ReactiveFormsModule],
  templateUrl: './teacher-editor.html',
  styleUrl: './teacher-editor.scss',
})
export class TeacherEditor implements OnInit {
  readonly teacher = input.required<TeacherProfile>();
  readonly opener = input<HTMLElement>();
  readonly saved = output<TeacherProfile>();
  readonly dismissed = output<void>();
  protected readonly departments;
  protected readonly departmentId = new FormControl(0, { nonNullable: true, validators: Validators.min(1) });
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor(departments: DepartmentService, private readonly teachers: TeacherService,
    private readonly destroyRef: DestroyRef) {
    this.departments = toSignal(departments.list().pipe(catchError(() => of(null))));
  }

  ngOnInit(): void {
    this.departmentId.setValue(this.teacher().departmentId);
  }

  protected save(): void {
    if (this.busy() || this.departmentId.invalid || !this.departments()?.some(row => row.id === this.departmentId.value)
      || this.departmentId.value === this.teacher().departmentId) return;
    this.error.set('');
    this.busy.set(true);
    this.teachers.updateDepartment(this.teacher().id, this.departmentId.value)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: teacher => { this.busy.set(false); this.saved.emit(teacher); },
        error: response => {
          const validation = Object.values(response.error?.errors ?? {}).flat().join(' ');
          this.error.set(response.error?.detail || validation || response.error?.title || 'Could not update the teacher.');
          this.busy.set(false);
        },
      });
  }
}
