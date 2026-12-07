import { Component, DestroyRef, computed, signal } from '@angular/core';

import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';

import {
  PortalType,
  SidebarNavGroup,
  portalNavigation,
} from '../../config/portal-navigation.config';

import { Sidebar } from '../sidebar/sidebar';
import { Topbar } from '../topbar/topbar';

@Component({
  selector: 'app-portal-layout',
  standalone: true,
  imports: [RouterOutlet, Sidebar, Topbar],
  templateUrl: './portal-layout.html',
  styleUrl: './portal-layout.scss',
})
export class PortalLayout {
  readonly isMobileMenuOpen = signal(false);
  readonly isSidebarCollapsed = signal(false);
  readonly parentCrumb = signal<{ label: string; link: string } | undefined>(undefined);
  readonly pageName = signal('Dashboard');

  readonly portalName: string;
  readonly portal: PortalType;
  readonly navigationGroups: SidebarNavGroup[];
  readonly userName = computed(() => this.authService.displayName() ?? 'User');

  readonly userRole = computed(() => this.authService.currentUser()?.role ?? '');

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly destroyRef: DestroyRef,
  ) {
    const portal: unknown = this.route.snapshot.data['portal'];

    if (!isPortalType(portal)) {
      throw new Error('Invalid portal configuration.');
    }

    this.portal = portal;
    this.portalName = this.getPortalName(portal);
    this.navigationGroups = portalNavigation[portal];

    this.updatePageName();
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.updatePageName();
        this.closeMobileMenu();
      });
  }

  toggleSidebar(): void {
    this.isSidebarCollapsed.update((value) => !value);
  }

  toggleMobileMenu(): void {
    this.isMobileMenuOpen.update((value) => !value);
  }

  closeMobileMenu(): void {
    this.isMobileMenuOpen.set(false);
  }

  logout(): void {
    this.closeMobileMenu();
    this.authService.logout();
    void this.router.navigateByUrl('/login');
  }

  private updatePageName(): void {
    let page = this.route.snapshot;
    while (page.firstChild) page = page.firstChild;
    this.parentCrumb.set(page.data['parentCrumb']);
    this.pageName.set(page.data['pageName'] ?? 'Dashboard');
  }

  private getPortalName(portal: PortalType): string {
    switch (portal) {
      case 'admin':
        return 'Administrator';
      case 'teacher':
        return 'Teacher';
      case 'student':
        return 'Student';
    }
  }
}

function isPortalType(value: unknown): value is PortalType {
  return value === 'admin' || value === 'teacher' || value === 'student';
}
