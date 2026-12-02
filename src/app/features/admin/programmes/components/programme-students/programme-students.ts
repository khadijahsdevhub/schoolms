import { Component, DestroyRef, computed, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, of, startWith, switchMap } from 'rxjs';

import { AuthService } from '../../../../../core/auth/auth.service';
import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { FormField } from '../../../../../shared/components/form-field/form-field';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { studentName } from '../../../students/models/student.model';
import { StudentService } from '../../../students/services/student.service';
import { ProgrammeDetailsResponse, ProgrammeStudent } from '../../models/programme.model';
import { ProgrammeService } from '../../services/programme.service';

type StudentRow = ProgrammeStudent & { name: string; levelLabel: string; admissionSession: string };

@Component({
  selector: 'app-programme-students',
  imports: [Alert, DataTable, FormDrawer, FormField, Pagination, ReactiveFormsModule, SectionCard],
  templateUrl: './programme-students.html',
  styleUrl: './programme-students.scss',
})
export class ProgrammeStudents {
  readonly programme = input.required<ProgrammeDetailsResponse>();
  readonly studentAdded = output<void>();
  private readonly programmeId = computed(() => this.programme().id);
  protected readonly levels = computed(() => {
    const programme = this.programme();
    const scheduled = Array.from({ length: Math.min(programme.durationInYears, 9) }, (_, index) => (index + 1) * 100);
    const recorded = (programme.studentCountsByLevel ?? []).map(row => row.level);
    return [...new Set([...scheduled, ...recorded])].sort((left, right) => left - right);
  });
  protected readonly canAdd = computed(() => this.auth.currentUser()?.permission === 'students:manage');
  protected readonly query = signal<{ page: number; pageSize: number; level?: number }>({ page: 1, pageSize: 10 });
  protected readonly roster;
  protected readonly rows = computed(() => (this.roster()?.students ?? []).map(student => ({
    ...student,
    name: studentName(student),
    levelLabel: `${student.level} Level`,
    admissionSession: student.admissionYear ? `${student.admissionYear}/${student.admissionYear + 1}` : '',
  })));
  protected readonly columns: readonly TableColumn<StudentRow>[] = [
    { key: 'name', label: 'Student', rowHeader: true, link: row => '/admin/students/' + row.id },
    { key: 'matricNumber', label: 'Matric number' },
    { key: 'levelLabel', label: 'Level' },
    { key: 'admissionSession', label: 'Admission session' },
  ];
  protected readonly studentKey = (student: ProgrammeStudent) => student.id;
  protected readonly adding = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly form;

  constructor(
    programmes: ProgrammeService,
    private readonly students: StudentService,
    private readonly auth: AuthService,
    builder: FormBuilder,
    private readonly destroyRef: DestroyRef,
  ) {
    this.form = builder.nonNullable.group({
      userId: [0, [Validators.required, Validators.min(1), Validators.max(2147483647), Validators.pattern(/^\d+$/)]],
      admissionYear: [0, [Validators.required, Validators.min(2000), Validators.max(9999), Validators.pattern(/^\d+$/)]],
      level: [100, [Validators.required, Validators.min(100), Validators.max(900), Validators.pattern(/^\d+$/)]],
    });
    const request = computed(() => ({ id: this.programmeId(), ...this.query() }));
    this.roster = toSignal(toObservable(request).pipe(
      switchMap(({ id, page, pageSize, level }) => programmes.roster(id, page, pageSize, level)
        .pipe(catchError(() => of(null)), startWith(undefined))),
    ));
  }

  protected selectLevel(value: string): void {
    this.query.update(query => ({ ...query, level: value ? Number(value) : undefined, page: 1 }));
  }

  protected changePage(page: number, pageSize = this.query().pageSize): void {
    this.query.update(query => ({ ...query, page, pageSize }));
  }

  protected openAdd(): void {
    this.form.reset({ userId: 0, admissionYear: 0, level: this.query().level ?? 100 });
    this.error.set('');
    this.adding.set(true);
  }

  protected save(): void {
    if (!this.canAdd() || this.saving() || this.form.invalid) return;
    this.saving.set(true);
    this.error.set('');
    this.students.create({ ...this.form.getRawValue(), programmeId: this.programmeId() })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.saving.set(false);
          this.adding.set(false);
          this.changePage(1);
          this.studentAdded.emit();
        },
        error: error => {
          this.saving.set(false);
          this.error.set(error.error?.detail ?? error.error?.title ?? 'Could not add the student.');
        },
      });
  }
}
