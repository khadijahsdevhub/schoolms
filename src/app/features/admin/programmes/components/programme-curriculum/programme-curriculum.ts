import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, of, startWith, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { ConfirmDialog } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import { DataTable, TableAction, TableActionEvent, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { FormField } from '../../../../../shared/components/form-field/form-field';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { NgTemplateOutlet } from '@angular/common';
import { CheckboxMultiSelect } from '../../../../../shared/components/checkbox-multi-select/checkbox-multi-select';
import { Course, CourseService } from '../../../courses/services/course.service';
import { DepartmentService } from '../../../departments/services/department.service';
import {
  CourseClassification, CurriculumPlacement, CurriculumSlot, StudyPlanSlot,
  curriculumPeriod, curriculumSemester, sameCurriculumSlot,
} from '../../models/curriculum.model';
import { Programme } from '../../models/programme.model';
import { programmeTitle } from '../../programme-title';
import { ProgrammeService } from '../../services/programme.service';

@Component({
  selector: 'app-programme-curriculum',
  imports: [Alert, CheckboxMultiSelect, ConfirmDialog, DataTable, FormDrawer, FormField, LoadingState, NgTemplateOutlet, Pagination, ReactiveFormsModule, SectionCard],
  templateUrl: './programme-curriculum.html',
  styleUrl: './programme-curriculum.scss',
})
export class ProgrammeCurriculum {
  readonly programme = input.required<Programme>();
  private readonly programmeId = computed(() => this.programme().id);
  protected readonly postgraduate = computed(() => this.programme().studyType !== 'Undergraduate');
  protected readonly periodLabel = curriculumPeriod;
  protected readonly semesterLabel = curriculumSemester;
  protected readonly programmeLabel = computed(() => programmeTitle(this.programme()));
  private readonly requestedSlot = signal<CurriculumSlot | undefined>(undefined);
  private readonly planRevision = signal(0);
  private readonly sliceRevision = signal(0);
  protected readonly plan;
  protected readonly slice;
  protected readonly courseOptions;
  protected readonly picker;
  protected readonly pickerPage = signal(1);
  protected readonly pickerDepartmentIds = signal<readonly number[]>([]);
  protected readonly pickerSearch = signal('');
  protected readonly pickerDepartments;
  protected readonly departmentOptions = computed(() => {
    const id = this.programme().departmentId;
    const departments = this.pickerDepartments() ?? [];
    return departments.some(row => row.id === id) ? departments
      : [{ id, name: this.programme().departmentName || 'Programme department' }, ...departments];
  });
  private readonly pickerRevision = signal(0);
  protected readonly batchSlot = signal<CurriculumSlot | undefined>(undefined);
  protected readonly programmeAssignments;
  protected readonly assignedCourses = computed(() => new Map(
    (this.programmeAssignments()?.courses ?? []).map(row => [row.courseId, row]),
  ));
  protected readonly savedCourses = computed(() => {
    const target = this.batchSlot();
    return target ? (this.programmeAssignments()?.courses ?? []).filter(row => sameCurriculumSlot(row, target)) : [];
  });
  protected readonly savedCourseIds = computed(() => new Set(this.savedCourses().map(row => row.courseId)));
  protected readonly selectedCourses = signal<readonly { course: Course; classification: CourseClassification }[]>([]);
  protected readonly selectedCourseIds = computed(() => new Set(this.selectedCourses().map(row => row.course.id)));
  protected readonly conflictIds = signal<ReadonlySet<number>>(new Set());
  protected readonly slots = computed(() => this.plan()?.validSlots ?? []);
  protected readonly periods = computed(() => this.slots().filter((slot, index, slots) =>
    slots.findIndex(other => other.level === slot.level && other.studyYear === slot.studyYear) === index));
  protected readonly selectedSlot = computed(() => {
    const requested = this.requestedSlot();
    return (requested && this.slots().find(slot => sameCurriculumSlot(slot, requested))) ?? this.slots()[0];
  });
  protected readonly semesters = computed(() => {
    const selected = this.selectedSlot();
    return this.slots().filter(slot => slot.level === selected?.level && slot.studyYear === selected?.studyYear);
  });
  protected readonly editor = signal<'plan' | 'new' | CurriculumPlacement | null>(null);
  protected readonly deleting = signal<CurriculumPlacement | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected opener?: HTMLElement;
  protected readonly assignmentForm;
  protected readonly planSlots;
  protected readonly columns: readonly TableColumn<CurriculumPlacement>[] = [
    { key: 'code', label: 'Course code', rowHeader: true, link: row => '/admin/courses/' + row.courseId },
    { key: 'name', label: 'Course title' },
    { key: 'creditUnits', label: 'Credit units' },
    { key: 'classification', label: 'Type' },
  ];
  protected readonly actions: readonly TableAction<CurriculumPlacement>[] = [
    { id: 'edit', label: 'Edit', icon: 'fa-solid fa-pen' },
    { id: 'remove', label: 'Remove', icon: 'fa-solid fa-trash', danger: true },
  ];
  protected readonly assignmentKey = (row: CurriculumPlacement) => row.assignmentId;

  constructor(
    private readonly programmes: ProgrammeService,
    courses: CourseService,
    departments: DepartmentService,
    private readonly builder: FormBuilder,
    private readonly destroyRef: DestroyRef,
  ) {
    this.assignmentForm = builder.nonNullable.group({
      courseId: [0, Validators.min(1)],
      slotIndex: [0, Validators.min(0)],
      classification: builder.nonNullable.control<CourseClassification>('Compulsory', Validators.required),
    });
    this.planSlots = new FormArray([this.planRow({ studyYear: 1, semesterPosition: 1 })]);
    const planRequest = computed(() => ({ id: this.programmeId(), revision: this.planRevision() }));
    this.plan = toSignal(toObservable(planRequest).pipe(
      switchMap(({ id }) => programmes.curriculum(id).pipe(catchError(() => of(null)), startWith(undefined))),
    ));
    const sliceRequest = computed(() => ({
      id: this.programmeId(), slot: this.selectedSlot(), revision: this.sliceRevision(),
    }));
    this.slice = toSignal(toObservable(sliceRequest).pipe(
      switchMap(({ id, slot }) => slot
        ? programmes.curriculum(id, slot).pipe(catchError(() => of(null)), startWith(undefined))
        : of(undefined)),
    ));
    const courseDepartmentId = computed(() => {
      const editor = this.editor();
      return editor && typeof editor === 'object' ? this.programme().departmentId : undefined;
    });
    this.courseOptions = toSignal(toObservable(courseDepartmentId).pipe(
      switchMap(id => id === undefined ? of(undefined)
        : courses.listByDepartment(id).pipe(catchError(() => of(null)), startWith(undefined))),
    ));
    const pickerRequest = computed(() => this.editor() === 'new'
      ? { departmentIds: this.pickerDepartmentIds(), search: this.pickerSearch(), page: this.pickerPage(), revision: this.pickerRevision() } : undefined);
    const showPicker = computed(() => this.editor() === 'new');
    this.pickerDepartments = toSignal(toObservable(showPicker).pipe(
      switchMap(show => show ? departments.list().pipe(catchError(() => of(null))) : of(undefined)),
    ));
    this.picker = toSignal(toObservable(pickerRequest).pipe(
      switchMap(request => request
        ? courses.page({ departmentIds: request.departmentIds, page: request.page, pageSize: 10,
          sortBy: 'name', sortDescending: false }, undefined, request.search)
          .pipe(catchError(() => of(null)), startWith(undefined))
        : of(undefined)),
    ));
    const assignmentRequest = computed(() => this.editor() === 'new' ? this.programmeId() : undefined);
    this.programmeAssignments = toSignal(toObservable(assignmentRequest).pipe(
      switchMap(id => id === undefined ? of(undefined)
        : programmes.curriculum(id).pipe(catchError(() => of(null)), startWith(undefined))),
    ));

  }

  protected retryPlan(): void { this.planRevision.update(value => value + 1); }
  protected retrySlice(): void { this.sliceRevision.update(value => value + 1); }
  protected selectSlot(slot: CurriculumSlot): void { this.requestedSlot.set(slot); }

  protected selectPeriod(index: string): void {
    const period = this.periods()[Number(index)];
    const semester = this.selectedSlot()?.semesterPosition;
    if (!period) return;
    this.selectSlot(this.slots().find(slot => slot.level === period.level &&
      slot.studyYear === period.studyYear && slot.semesterPosition === semester) ?? period);
  }

  protected openPlan(trigger: HTMLElement): void {
    this.opener = trigger;
    this.error.set('');
    this.planSlots.clear();
    for (const slot of this.slots()) {
      if (slot.studyYear !== null) this.planSlots.push(this.planRow({ studyYear: slot.studyYear, semesterPosition: slot.semesterPosition }));
    }
    if (!this.planSlots.length) this.addPlanSlot();
    this.editor.set('plan');
  }

  protected addPlanSlot(): void {
    this.planSlots.push(this.planRow({ studyYear: 1, semesterPosition: 1 }));
  }

  protected openBulk(trigger: HTMLElement): void {
    const slot = this.selectedSlot();
    const current = this.slice();
    if (!slot || !current) return;
    this.opener = trigger;
    this.error.set('');
    this.batchSlot.set(slot);
    this.pickerPage.set(1);
    this.pickerDepartmentIds.set([this.programme().departmentId]);
    this.pickerSearch.set('');
    this.selectedCourses.set([]);
    this.conflictIds.set(new Set());
    this.editor.set('new');
  }

  protected toggleCourse(course: Course, checked: boolean): void {
    if (!this.programmeAssignments() || this.assignedCourses().has(course.id)) return;
    if (checked) {
      if (!this.selectedCourseIds().has(course.id)) {
        this.selectedCourses.update(rows => [...rows, { course, classification: 'Compulsory' }]);
      }
    } else {
      this.selectedCourses.update(rows => rows.filter(row => row.course.id !== course.id));
      this.conflictIds.update(ids => new Set([...ids].filter(id => id !== course.id)));
    }
  }

  protected retryPicker(): void { this.pickerRevision.update(value => value + 1); }

  protected filterPicker(departments: readonly number[], search: string): void {
    this.pickerDepartmentIds.set(departments);
    this.pickerSearch.set(search);
    this.pickerPage.set(1);
  }

  protected editingCourse() {
    const editor = this.editor();
    return editor && typeof editor === 'object' ? editor : undefined;
  }

  protected classifyCourse(id: number, classification: string): void {
    if (classification !== 'Compulsory' && classification !== 'Elective') return;
    this.selectedCourses.update(rows => rows.map(row =>
      row.course.id === id ? { ...row, classification } : row));
  }

  protected saveBatch(): void {
    const slot = this.batchSlot();
    const courses = this.selectedCourses();
    if (this.busy() || !slot || !courses.length || !this.programmeAssignments() || this.editor() !== 'new') return;
    this.busy.set(true);
    this.error.set('');
    this.conflictIds.set(new Set());
    this.programmes.addAssignments(this.programmeId(), {
      ...(slot.level !== null ? { level: slot.level } : { studyYear: slot.studyYear! }),
      semesterPosition: slot.semesterPosition,
      courses: courses.map(row => ({ courseId: row.course.id, classification: row.classification })),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.busy.set(false);
        this.closeEditor();
        this.selectSlot(slot);
        this.retrySlice();
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 409 && Array.isArray(error.error?.courseIds)) {
          this.conflictIds.set(new Set(error.error.courseIds));
        }
        this.saveFailed(error, 'Could not add the selected courses.');
      },
    });
  }

  protected openAssignment(trigger: HTMLElement, assignment: CurriculumPlacement): void {
    this.opener = trigger;
    this.error.set('');
    this.assignmentForm.reset({
      courseId: assignment.courseId,
      slotIndex: this.slots().findIndex(item => sameCurriculumSlot(item, assignment)),
      classification: assignment.classification,
    });
    this.editor.set(assignment);
  }

  protected handleAction(action: TableActionEvent<CurriculumPlacement>): void {
    if (action.id === 'edit') this.openAssignment(action.trigger, action.row);
    else {
      this.error.set('');
      this.deleting.set(action.row);
    }
  }

  protected closeEditor(): void {
    this.editor.set(null);
    this.error.set('');
  }

  protected savePlan(): void {
    if (this.busy() || this.planSlots.invalid) return;
    this.busy.set(true);
    this.error.set('');
    this.programmes.saveCurriculumPlan(this.programmeId(), this.planSlots.getRawValue())
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.busy.set(false);
          this.closeEditor();
          this.retryPlan();
        },
        error: error => this.saveFailed(error, 'Could not save the study plan.'),
      });
  }

  protected saveAssignment(): void {
    if (this.busy() || this.assignmentForm.invalid) return;
    const { courseId, slotIndex, classification } = this.assignmentForm.getRawValue();
    const slot = this.slots()[slotIndex];
    const editor = this.editor();
    if (!slot || !editor || typeof editor !== 'object') return;
    this.busy.set(true);
    this.error.set('');
    this.programmes.saveAssignment(this.programmeId(), { ...slot, courseId, classification },
      editor.assignmentId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.busy.set(false);
          this.closeEditor();
          this.selectSlot(slot);
          this.retrySlice();
        },
        error: error => this.saveFailed(error, 'Could not save the assignment.'),
      });
  }

  protected removeAssignment(): void {
    const assignment = this.deleting();
    if (this.busy() || !assignment) return;
    this.busy.set(true);
    this.error.set('');
    this.programmes.removeAssignment(this.programmeId(), assignment.assignmentId)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.busy.set(false);
          this.deleting.set(null);
          this.retrySlice();
        },
        error: error => {
          this.deleting.set(null);
          this.saveFailed(error, 'Could not remove the assignment.');
        },
      });
  }

  private planRow(slot: StudyPlanSlot) {
    return this.builder.nonNullable.group({
      studyYear: [slot.studyYear, [Validators.required, Validators.min(1), Validators.max(2147483647), Validators.pattern(/^\d+$/)]],
      semesterPosition: [slot.semesterPosition, Validators.required],
    });
  }

  private saveFailed(error: { error?: { detail?: string; title?: string; errors?: Record<string, string[]> } }, fallback: string): void {
    this.busy.set(false);
    const problem = error.error;
    this.error.set(problem?.detail || Object.values(problem?.errors ?? {}).flat().join(' ') || problem?.title || fallback);
  }
}
