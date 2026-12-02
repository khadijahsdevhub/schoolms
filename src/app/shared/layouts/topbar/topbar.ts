import { Component, input, output, signal } from '@angular/core';
import { ThemeService } from '../../../core/services/theme.service';
import { Breadcrumb } from '../../components/breadcrumb/breadcrumb';
import { SectionCard } from '../../components/section-card/section-card';
import { FormDrawer } from '../../components/form-drawer/form-drawer';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [FormDrawer, SectionCard, Breadcrumb],
  templateUrl: './topbar.html',
  styleUrl: './topbar.scss',
})
export class Topbar {
  readonly portalName = input.required<string>();
  readonly parentCrumb = input<{ label: string; link: string }>();
  readonly pageName = input.required<string>();
  readonly userName = input<string>('User');
  readonly userRole = input<string>('');

  readonly menuClicked = output<void>();
  readonly logoutClicked = output<void>();
  protected readonly accountPanel = signal<'profile' | 'settings' | null>(null);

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
