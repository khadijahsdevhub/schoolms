import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, finalize, map, of, startWith, switchMap, tap } from 'rxjs';
import { Alert } from '../../../../shared/components/alert/alert';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { LoadingState } from '../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { SectionCard } from '../../../../shared/components/section-card/section-card';
import { CourseOfferingService } from '../../../admin/course-offerings/services/course-offering.service';
import { campusTimeOffset, classSessionError } from '../../class-session-display';
import { ClassSessionEditor } from '../../components/class-session-editor/class-session-editor';
import { ClassSession, ClassSessionService } from '../../services/class-session.service';

@Component({
  selector: 'app-class-session-details',
  imports: [Alert, ClassSessionEditor, ConfirmDialog, DatePipe, LoadingState, PageHeader, RouterLink, SectionCard],
  templateUrl: './class-session-details.html',
  styleUrl: './class-session-details.scss',
})
export class ClassSessionDetails {
  protected readonly timeOffset = campusTimeOffset;
  protected readonly result;
  protected readonly offering;
  protected readonly updated = signal<ClassSession | undefined>(undefined);
  protected readonly editor = signal<HTMLElement | undefined>(undefined);
  protected readonly confirming = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor(route: ActivatedRoute, private readonly sessions: ClassSessionService,
    private readonly router: Router, private readonly destroyRef: DestroyRef, offerings: CourseOfferingService) {
    this.result = toSignal(route.paramMap.pipe(
      map(params => Number(params.get('id'))), distinctUntilChanged(),
      tap(() => {
        this.updated.set(undefined);
        this.editor.set(undefined);
        this.confirming.set(false);
        this.error.set('');
      }),
      switchMap(id => Number.isInteger(id) && id > 0 && id <= 2147483647
        ? sessions.getById(id).pipe(
          catchError(error => of(classSessionError(error, error.status === 404 ? 'Class session not found.' : 'Could not load the class session.'))),
          startWith(undefined),
        ) : of('Class session not found.')),
    ));
    const offeringId = computed(() => {
      const session = this.updated() ?? this.result();
      return typeof session === 'object' ? session.courseOfferingId : undefined;
    });
    this.offering = toSignal(toObservable(offeringId).pipe(
      switchMap(id => id ? offerings.getById(id).pipe(catchError(() => of(undefined)), startWith(undefined)) : of(undefined)),
    ));
  }

  protected remove(session: ClassSession): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.sessions.delete(session.id).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false)),
    ).subscribe({
      next: () => {
        this.confirming.set(false);
        const current = this.result();
        if (typeof current === 'object' && current.id === session.id) {
          void this.router.navigate(['/admin/class-sessions'], { queryParams: { courseOfferingId: session.courseOfferingId } });
        }
      },
      error: error => {
        this.confirming.set(false);
        this.error.set(classSessionError(error, 'Could not delete the class session.'));
      },
    });
  }
}
