import { Component, computed, DestroyRef, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { ConfirmDialog } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { Toast } from '../../../../../shared/components/toast/toast';
import { programmeTitle } from '../../../programmes/programme-title';
import { ProgrammeService } from '../../../programmes/services/programme.service';
import { StudentEditor } from '../../components/student-editor/student-editor';
import { StudentAcademicRecords } from '../../components/student-academic-records/student-academic-records';
import { StudentTranscript } from '../../components/student-transcript/student-transcript';
import { StudentDetailsResponse, studentName } from '../../models/student.model';
import { StudentService } from '../../services/student.service';
import { studentError } from '../../student-error';

@Component({
  selector: 'app-student-details',
  imports: [Alert, ConfirmDialog, LoadingState, PageHeader, RouteTabs, RouterLink, SectionCard, StatusBadge, StudentAcademicRecords, StudentEditor, StudentTranscript, Toast],
  templateUrl: './student-details.html',
  styleUrl: './student-details.scss',
})
export class StudentDetails {
  protected readonly nameFor = studentName;
  protected readonly result;
  protected readonly view;
  protected readonly programmeLabel;
  protected readonly editor = signal<HTMLElement | undefined>(undefined);
  protected readonly accountAction = signal<'activate' | 'deactivate' | undefined>(undefined);
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');
  protected readonly notice = signal('');
  private readonly updated = signal<StudentDetailsResponse | undefined>(undefined);

  constructor(route: ActivatedRoute, private readonly students: StudentService, router: Router,
    private readonly destroyRef: DestroyRef, programmes: ProgrammeService) {
    this.view = toSignal(route.queryParamMap.pipe(map(params => params.get('view'))));
    const matric = router.currentNavigation()?.extras.state?.['registeredMatricNumber'];
    const initialId = Number(route.snapshot.paramMap.get('id'));
    const loaded = toSignal(route.paramMap.pipe(map(params => Number(params.get('id'))), distinctUntilChanged(), switchMap(id => {
      this.updated.set(undefined);
      this.editor.set(undefined);
      this.accountAction.set(undefined);
      this.actionError.set('');
      this.busy.set(false);
      this.notice.set(id === initialId && typeof matric === 'string' && matric
        ? 'Student registered. Matric number: ' + matric : '');
      if (!Number.isInteger(id) || id < 1 || id > 2147483647) return of('Student not found.');
      return students.getById(id).pipe(
        catchError(error => of(error.status === 404 ? 'Student not found.' : studentError(error, 'Could not load the student profile.'))),
        startWith(undefined),
      );
    })));
    this.result = computed(() => this.updated() ?? loaded());
    const programmeId = computed(() => {
      const student = this.result();
      return typeof student === 'object' ? student.programmeId : undefined;
    });
    const lookup = toSignal(toObservable(programmeId).pipe(switchMap(id => id
      ? programmes.getById(id).pipe(
          map(programme => ({ id, label: programmeTitle(programme) })),
          catchError(() => of(undefined)),
        )
      : of(undefined))));
    this.programmeLabel = computed(() => {
      const programme = lookup();
      return programme && programme.id === programmeId() ? programme.label : undefined;
    });
  }

  protected tabs(id: number) {
    const link = '/admin/students/' + id;
    return [
      { label: 'Overview', link },
      { label: 'Enrollments', link, queryParams: { view: 'enrollments' } },
      { label: 'Attendance', link, queryParams: { view: 'attendance' } },
      { label: 'Results', link, queryParams: { view: 'results' } },
    ];
  }

  protected onSaved(student: StudentDetailsResponse): void {
    this.updated.set(student);
    this.editor.set(undefined);
    this.notice.set('Student profile updated.');
  }

  protected changeAccount(student: StudentDetailsResponse): void {
    const action = this.accountAction();
    if (!action || this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    this.students.setActive(student.id, action === 'activate').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updated => {
        const current = this.result();
        if (typeof current !== 'object' || current.id !== student.id) return;
        this.updated.set(updated);
        this.busy.set(false);
        this.accountAction.set(undefined);
        this.notice.set(updated.isActive ? 'Student account reactivated.' : 'Student account deactivated.');
      },
      error: error => {
        const current = this.result();
        if (typeof current !== 'object' || current.id !== student.id) return;
        this.busy.set(false);
        this.accountAction.set(undefined);
        this.actionError.set(studentError(error, 'Could not change the account status.'));
      },
    });
  }
}
