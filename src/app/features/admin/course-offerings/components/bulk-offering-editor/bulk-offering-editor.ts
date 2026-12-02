import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { catchError, distinctUntilChanged, forkJoin, map, of, startWith, switchMap, tap } from 'rxjs';
import { RouterLink } from '@angular/router';
import { Alert } from '../../../../../shared/components/alert/alert';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { SearchableSelect } from '../../../../../shared/components/searchable-select/searchable-select';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { academicPhase, academicToday, AcademicSession, currentAcademicSession } from '../../../academic-sessions/models/academic-session.model';
import { curriculumPeriod, curriculumSemester } from '../../../programmes/models/curriculum.model';
import { programmeTitle } from '../../../programmes/programme-title';
import { ProgrammeService } from '../../../programmes/services/programme.service';
import { SemesterSummary } from '../../../semesters/services/semester.service';
import { TeacherService } from '../../../teachers/services/teacher.service';
import { courseOfferingError } from '../../course-offering-error';
import { CourseOfferingService, OfferingCurriculumScope } from '../../services/course-offering.service';

@Component({
  selector: 'app-bulk-offering-editor',
  imports: [Alert, FormDrawer, LoadingState, ReactiveFormsModule, RouterLink, SearchableSelect, StatusBadge],
  templateUrl: './bulk-offering-editor.html',
  styleUrl: './bulk-offering-editor.scss',
})
export class BulkOfferingEditor implements OnInit {
  readonly sessions = input.required<readonly AcademicSession[]>();
  readonly semesters = input.required<readonly SemesterSummary[]>();
  readonly initialScope = input<{ academicSessionId?: number; semesterId?: number }>({});
  readonly opener = input<HTMLElement>();
  readonly saved = output<void>();
  readonly dismissed = output<void>();

  protected readonly form = new FormGroup({
    programmeId: new FormControl(0, { nonNullable: true }),
    sessionId: new FormControl(0, { nonNullable: true }),
    semesterId: new FormControl(0, { nonNullable: true }),
    period: new FormControl(0, { nonNullable: true }),
  });
  protected readonly selection;
  protected readonly programmes;
  protected readonly visibleSemesters = computed(() =>
    this.semesters().filter(row => row.academicSessionId === this.selection().sessionId));
  protected readonly scheduledSemester = computed(() =>
    this.visibleSemesters().find(row => row.id === this.selection().semesterId));
  protected readonly position = computed(() => {
    const semester = this.scheduledSemester();
    const position = semester?.semesterPosition;
    return position === 1 || position === 2 ? position : undefined;
  });
  protected readonly positionLabel = computed(() => {
    const position = this.position();
    return position ? curriculumSemester(position) : 'Unavailable';
  });
  protected readonly plan;
  protected readonly periods = computed(() => (this.plan()?.validSlots ?? []).filter(slot =>
    slot.semesterPosition === this.position()));
  protected readonly periodLabel = curriculumPeriod;
  private readonly scope;
  protected readonly candidates;
  protected readonly instructors;
  protected readonly assigned = signal<ReadonlyMap<number, number>>(new Map());
  protected readonly conflicts = signal<ReadonlySet<number>>(new Set());
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  private readonly revision = signal(0);
  private readonly loadedScope = signal<string | undefined>(undefined);
  protected readonly omitted = computed(() => (this.candidates()?.courses ?? []).filter(row =>
    row.classification === 'Compulsory' && !row.offeringId && !this.assigned().has(row.courseId)).length);
  protected readonly canSave = computed(() => this.loadedScope() === JSON.stringify(this.scope()) &&
    this.assigned().size > 0 && !this.conflicts().size &&
    [...this.assigned().values()].every(teacherId => teacherId > 0));

  constructor(programmes: ProgrammeService, teachers: TeacherService,
    private readonly offerings: CourseOfferingService, private readonly destroyRef: DestroyRef) {
    this.selection = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
      { initialValue: this.form.getRawValue() });
    this.programmes = toSignal(programmes.overviewProgrammeNames([]).pipe(
      map(rows => rows.map(row => ({ id: row.id, searchText: row.code, label: programmeTitle(row) }))
        .sort((a, b) => a.label.localeCompare(b.label))),
      catchError(() => of(null)),
    ));
    const programmeId = computed(() => this.selection().programmeId);
    this.plan = toSignal(toObservable(programmeId).pipe(switchMap(id => id
      ? programmes.curriculum(id).pipe(catchError(() => of(null)), startWith(undefined)) : of(undefined))));
    this.scope = computed((): OfferingCurriculumScope | undefined => {
      const { programmeId, semesterId, period } = this.selection();
      const slot = period ? this.periods()[period - 1] : undefined;
      if (!slot || !this.visibleSemesters().some(row => row.id === semesterId)) return undefined;
      return {
        programmeId, semesterId, semesterPosition: slot.semesterPosition,
        ...(slot.level !== null ? { level: slot.level } : { studyYear: slot.studyYear! }),
      };
    });
    const request = computed(() => ({ scope: this.scope(), revision: this.revision() }));
    this.candidates = toSignal(toObservable(request).pipe(
      distinctUntilChanged((a, b) => a.revision === b.revision && JSON.stringify(a.scope) === JSON.stringify(b.scope)),
      switchMap(({ scope }) => {
        this.assigned.set(new Map());
        this.loadedScope.set(undefined);
        this.conflicts.set(new Set());
        this.error.set('');
        return scope ? offerings.curriculumSlot(scope).pipe(
          tap(result => {
            this.loadedScope.set(JSON.stringify(scope));
            this.assigned.set(new Map(result.courses.filter(row =>
              row.classification === 'Compulsory' && !row.offeringId).map(row => [row.courseId, 0])));
          }),
          catchError(response => {
            this.error.set(courseOfferingError(response, 'Could not load courses for this slot.'));
            return of(null);
          }),
          startWith(undefined),
        ) : of(undefined);
      }),
    ));
    this.instructors = toSignal(toObservable(this.candidates).pipe(switchMap(result => {
      const ids = [...new Set((result?.courses ?? []).filter(row => !row.offeringId).map(row => row.departmentId))];
      return ids.length ? forkJoin(ids.map(id => teachers.activeByDepartment(id).pipe(
        map(rows => [id, rows] as const), catchError(() => of([id, null] as const)),
      ))).pipe(map(entries => new Map(entries)), startWith(undefined)) : of(undefined);
    })));
  }

  ngOnInit(): void {
    const scope = this.initialScope();
    const semester = this.semesters().find(row => row.id === scope.semesterId);
    const sessionId = scope.academicSessionId ?? semester?.academicSessionId ?? currentAcademicSession(this.sessions())?.id ?? 0;
    this.form.patchValue({
      sessionId,
      semesterId: semester?.academicSessionId === sessionId ? semester.id : this.currentSemesterId(sessionId),
    });
  }

  protected selectProgramme(programmeId: number): void {
    if (programmeId !== this.selection().programmeId) this.form.patchValue({ programmeId, period: 0 });
  }

  protected changeSession(sessionId: number): void {
    this.form.patchValue({ sessionId, semesterId: this.currentSemesterId(sessionId), period: 0 });
  }

  private currentSemesterId(sessionId: number): number {
    const today = academicToday();
    return this.semesters().filter(row => row.academicSessionId === sessionId && academicPhase(row, today).label === 'In progress')
      .sort((a, b) => b.startDate.localeCompare(a.startDate) || b.id - a.id)[0]?.id ?? 0;
  }

  protected reload(): void {
    this.revision.update(value => value + 1);
  }

  protected selectCourse(courseId: number, checked: boolean): void {
    this.assigned.update(previous => {
      const next = new Map(previous);
      if (checked) next.set(courseId, 0);
      else next.delete(courseId);
      return next;
    });
    if (!checked) this.clearConflict(courseId);
  }

  protected assignTeacher(courseId: number, teacherId: number): void {
    this.assigned.update(previous => new Map(previous).set(courseId, teacherId));
    this.clearConflict(courseId);
  }

  private clearConflict(courseId: number): void {
    this.conflicts.update(ids => new Set([...ids].filter(id => id !== courseId)));
  }

  protected save(): void {
    const scope = this.scope();
    if (!scope || !this.candidates() || !this.canSave() || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.offerings.createBulk(scope, [...this.assigned()].map(([courseId, teacherId]) => ({ courseId, teacherId })))
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => { this.saving.set(false); this.saved.emit(); },
        error: (response: unknown) => {
          this.saving.set(false);
          this.error.set(courseOfferingError(response, 'Could not create the offerings.'));
          if (response instanceof HttpErrorResponse && Array.isArray(response.error?.courseIds)) {
            this.conflicts.set(new Set(response.error.courseIds));
          }
        },
      });
  }
}
