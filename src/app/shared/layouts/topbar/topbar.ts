import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../../../core/services/theme.service';
import { Breadcrumb } from '../../components/breadcrumb/breadcrumb';
import { PortalType } from '../../config/portal-navigation.config';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [Breadcrumb, RouterLink],
  templateUrl: './topbar.html',
  styleUrl: './topbar.scss',
})
export class Topbar {
  readonly portalName = input.required<string>();
  readonly portal = input.required<PortalType>();
  readonly parentCrumb = input<{ label: string; link: string }>();
  readonly pageName = input.required<string>();
  readonly userName = input<string>('User');
  readonly userRole = input<string>('');

  readonly menuClicked = output<void>();
  readonly logoutClicked = output<void>();

  constructor(protected readonly themeService: ThemeService) {}

  protected dismissAccount(account: HTMLDetailsElement, event: MouseEvent): void {
    if (account.open && event.target instanceof Node && !account.contains(event.target)) {
      account.open = false;
    }
  }

  protected closeAccount(account: HTMLDetailsElement, trigger: HTMLElement, event: Event): void {
    if (!account.open) return;
    event.preventDefault();
    account.open = false;
    trigger.focus();
  }
}
