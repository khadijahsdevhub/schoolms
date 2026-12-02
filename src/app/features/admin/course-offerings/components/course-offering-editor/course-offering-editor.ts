import { Component, computed, DestroyRef, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, of } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { FormField } from '../../../../../shared/components/form-field/form-field';
import { AcademicSessionService } from '../../../academic-sessions/services/academic-session.service';
import { CourseRecord } from '../../../courses/services/course.service';
import { SemesterSummary } from '../../../semesters/services/semester.service';
import { TeacherService } from '../../../teachers/services/teacher.service';
import { CourseOffering, CourseOfferingService } from '../../services/course-offering.service';
import { courseOfferingError } from '../../course-offering-error';

@Component({
  selector: 'app-course-offering-editor',
  imports: [Alert, FormDrawer, FormField, ReactiveFormsModule],
  templateUrl: './course-offering-editor.html',
  styleUrl: './course-offering-editor.scss',
})
export class CourseOfferingEditor implements OnInit {
  readonly offering = input.required<CourseOffering | null>();
  readonly courses = input.required<readonly CourseRecord[] | null | undefined>();
  readonly semesters = input.required<readonly SemesterSummary[] | null | undefined>();
  readonly initialScope = input<{ courseId?: number; academicSessionId?: number; semesterId?: number }>({});
  readonly opener = input<HTMLElement>();
  readonly focusFallback = input<HTMLElement>();
  readonly saved = output<void>();
  readonly dismissed = output<void>();

  protected readonly saving = signal(false);
  protected readonly saveError = signal('');
  protected readonly form = new FormGroup({
    courseId: new FormControl(0, { nonNullable: true, validators: [Validators.min(1)] }),
    academicSessionId: new FormControl(0, { nonNullable: true, validators: [Validators.min(1)] }),
    semesterId: new FormControl(0, { nonNullable: true, validators: [Validators.min(1)] }),
    teacherId: new FormControl(0, { nonNullable: true, validators: [Validators.min(1)] }),
  });
  protected readonly courseId;
  protected readonly sessionId;
  protected readonly semesterId;
  protected readonly teacherId;
  protected readonly instructors;
  protected readonly eligibleInstructors;
  protected readonly selectedCourse = computed(() => this.courses()?.find(course => course.id === this.courseId()));
  protected readonly savedTeacherIneligible = computed(() => {
    const record = this.offering();
    return !!record && record.courseId === this.courseId() && !!this.instructors()
      && !this.eligibleInstructors().some(teacher => teacher.id === record.teacherId);
  });
  protected readonly sessions;
  protected readonly visibleSemesters = computed(() =>
    (this.semesters() ?? []).filter(semester => semester.academicSessionId === this.sessionId()),
  );
  protected readonly canSave = computed(() =>
    this.visibleSemesters().some(semester => semester.id === this.semesterId()) &&
    this.eligibleInstructors().some(teacher => teacher.id === this.teacherId()),
  );

  constructor(private readonly service: CourseOfferingService, teachers: TeacherService,
    academicSessions: AcademicSessionService, private readonly destroyRef: DestroyRef) {
    this.sessions = toSignal(academicSessions.list().pipe(catchError(() => of(null))));
    this.courseId = toSignal(this.form.controls.courseId.valueChanges, { initialValue: 0 });
    this.sessionId = toSignal(this.form.controls.academicSessionId.valueChanges, { initialValue: 0 });
    this.semesterId = toSignal(this.form.controls.semesterId.valueChanges, { initialValue: 0 });
    this.teacherId = toSignal(this.form.controls.teacherId.valueChanges, { initialValue: 0 });
    this.instructors = toSignal(teachers.list().pipe(catchError(() => of(null))));
    this.eligibleInstructors = computed(() => {
      const departmentId = this.selectedCourse()?.departmentId;
      return (this.instructors() ?? []).filter(teacher => teacher.isActive && teacher.departmentId === departmentId);
    });
  }

  ngOnInit(): void {
    const offering = this.offering();
    const scope = this.initialScope();
    this.form.setValue({
      courseId: offering?.courseId ?? scope.courseId ?? 0,
      academicSessionId: offering?.academicSessionId ?? scope.academicSessionId
        ?? this.semesters()?.find(semester => semester.id === scope.semesterId)?.academicSessionId ?? 0,
      semesterId: offering?.semesterId ?? scope.semesterId ?? 0,
      teacherId: offering?.teacherId ?? 0,
    });
  }

  protected save(): void {
    if (this.form.invalid || !this.canSave() || this.saving()) return;
    const { courseId, semesterId, teacherId } = this.form.getRawValue();
    const fields = { courseId, semesterId, teacherId };
    const offering = this.offering();
    this.saving.set(true);
    this.saveError.set('');
    const request = offering ? this.service.update(offering.id, fields) : this.service.create(fields);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit();
      },
      error: error => {
        this.saving.set(false);
        this.saveError.set(courseOfferingError(error, 'Could not save the offering.'));
      },
    });
  }
}
