import { Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, switchMap } from 'rxjs';
import { AcademicSessionService } from '../../../features/admin/academic-sessions/services/academic-session.service';

const ADMIN_WORKSPACE = 'ADMIN PORTAL';

@Component({
  selector: 'app-page-header',
  templateUrl: './page-header.html',
  styleUrl: './page-header.scss',
})
export class PageHeader {
  readonly heading = input.required<string>();
  readonly workspace = input('');
  readonly description = input('');
  readonly welcome = input('');
  readonly featured = input(false);
  private readonly sessionName;
  protected readonly workspaceLabel = computed(() => {
    const workspace = this.workspace();
    const sessionName = this.sessionName();
    return workspace === ADMIN_WORKSPACE && sessionName ? `${workspace} · ${sessionName}` : workspace;
  });

  constructor(academicSessions: AcademicSessionService) {
    this.sessionName = toSignal(toObservable(this.workspace).pipe(
      switchMap(workspace => workspace === ADMIN_WORKSPACE
        ? academicSessions.latest().pipe(map(session => session?.name), catchError(() => of(undefined)))
        : of(undefined)),
    ));
  }
}
