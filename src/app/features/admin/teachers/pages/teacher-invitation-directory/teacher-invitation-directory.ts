import { DatePipe } from '@angular/common';
import { Component, DestroyRef, signal, TemplateRef } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, map, Observable, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { ConfirmDialog } from '../../../../../shared/components/confirm-dialog/confirm-dialog';
import { DataTable, TableAction, TableActionEvent, TableCellContext, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { TeacherInvite } from '../../components/teacher-invite/teacher-invite';
import { InvitationSort, InvitationStatus, IssuedTeacherInvitation, TeacherInvitation, TeacherInvitationService } from '../../services/teacher-invitation.service';

@Component({
  selector: 'app-teacher-invitation-directory',
  imports: [Alert, ConfirmDialog, DataTable, DatePipe, PageHeader, Pagination, SectionCard, StatusBadge, TeacherInvite],
  templateUrl: './teacher-invitation-directory.html',
  styleUrl: './teacher-invitation-directory.scss',
})
export class TeacherInvitationDirectory {
  protected readonly statuses: readonly InvitationStatus[] = ['Pending', 'Accepted', 'Expired', 'Revoked'];
  protected readonly query = signal<{ page: number; key: InvitationSort; descending: boolean; status: InvitationStatus | '' }>({
    page: 1, key: 'createdAtUtc', descending: true, status: '',
  });
  protected readonly result;
  protected readonly inviting;
  protected readonly pending = signal<{ action: 'resend' | 'revoke'; row: TeacherInvitation } | null>(null);
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');
  protected readonly notice = signal('');
  protected readonly issued = signal<IssuedTeacherInvitation | null>(null);
  protected readonly copyStatus = signal('');
  protected readonly rowKey = (row: TeacherInvitation) => row.id;
  protected readonly actions: readonly TableAction<TeacherInvitation>[] = [
    { id: 'resend', label: 'Resend', icon: 'fa-solid fa-envelope', iconOnly: true,
      disabled: row => row.status !== 'Pending' && row.status !== 'Expired' },
    { id: 'revoke', label: 'Revoke', icon: 'fa-solid fa-ban', iconOnly: true, danger: true,
      disabled: row => row.status !== 'Pending' },
  ];

  constructor(private readonly invitations: TeacherInvitationService, private readonly route: ActivatedRoute,
    private readonly router: Router, private readonly destroyRef: DestroyRef) {
    this.inviting = toSignal(route.queryParamMap.pipe(map(params => params.get('invite') === '1')));
    this.result = toSignal(toObservable(this.query).pipe(
      switchMap(({ page, key, descending, status }) => invitations.page(page, key, descending, status)
        .pipe(catchError(() => of(null)), startWith(undefined))),
    ));
  }

  protected columns(created: TemplateRef<TableCellContext<TeacherInvitation>>,
    expires: TemplateRef<TableCellContext<TeacherInvitation>>,
    status: TemplateRef<TableCellContext<TeacherInvitation>>): readonly TableColumn<TeacherInvitation>[] {
    return [
      { key: 'email', label: 'Email', sortable: true, rowHeader: true },
      { key: 'departmentName', label: 'Department', sortable: true },
      { key: 'createdAtUtc', label: 'Created', sortable: true, template: created },
      { key: 'expiresAtUtc', label: 'Expires', sortable: true, template: expires },
      { key: 'status', label: 'Status', sortable: true, template: status },
    ];
  }

  protected toggleInvite(open: boolean): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { invite: open ? 1 : null }, queryParamsHandling: 'merge' });
  }

  protected onIssued(invitation: IssuedTeacherInvitation): void {
    this.issued.set(invitation);
    this.copyStatus.set('');
    this.notice.set('');
    this.toggleInvite(false);
    this.changePage(1);
  }

  protected async copyToken(invitation: IssuedTeacherInvitation): Promise<void> {
    try {
      await navigator.clipboard.writeText(invitation.token);
      if (this.issued() === invitation) this.copyStatus.set('Invitation token copied.');
    } catch {
      if (this.issued() === invitation) this.copyStatus.set('Copy the token from the text field.');
    }
  }

  protected onAction({ id, row }: TableActionEvent<TeacherInvitation>): void {
    if (id !== 'resend' && id !== 'revoke') return;
    this.actionError.set('');
    this.notice.set('');
    this.pending.set({ action: id, row });
  }

  protected confirmAction(): void {
    const pending = this.pending();
    if (!pending || this.busy()) return;
    this.busy.set(true);
    const request: Observable<IssuedTeacherInvitation | undefined> = pending.action === 'resend' ? this.invitations.resend(pending.row.id)
      : this.invitations.revoke(pending.row.id).pipe(map(() => undefined));
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: invitation => {
        this.busy.set(false);
        this.pending.set(null);
        if (invitation) {
          this.onIssued(invitation);
        } else {
          this.notice.set('Invitation revoked.');
          if (this.issued()?.id === pending.row.id) this.issued.set(null);
          this.changePage(1);
        }
      },
      error: response => {
        this.busy.set(false);
        this.pending.set(null);
        this.actionError.set(response.error?.detail || response.error?.title || 'Could not update the invitation.');
      },
    });
  }

  protected selectStatus(value: string): void {
    const status = this.statuses.find(status => status === value) ?? '';
    this.query.update(query => ({ ...query, status, page: 1 }));
  }

  protected sort(key: keyof TeacherInvitation): void {
    if (key === 'id' || key === 'departmentId' || key === 'acceptedAtUtc') return;
    this.query.update(query => ({ ...query, key, descending: key === query.key && !query.descending, page: 1 }));
  }

  protected changePage(page: number): void {
    this.query.update(query => ({ ...query, page }));
  }
}
