import { DatePipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { PortalType, portalNavigation } from '../../config/portal-navigation.config';
import { PageHeader } from '../page-header/page-header';
import { FormDrawer } from '../form-drawer/form-drawer';
import { LoadingState } from '../loading-state/loading-state';
import { EmptyState } from '../empty-state/empty-state';
import { StatCard } from '../stat-card/stat-card';
import { SectionCard } from '../section-card/section-card';
import { CalendarEntry, DashboardMetric } from './dashboard.model';

const bannerHeadings: Record<PortalType, string> = {
  admin: 'A thriving campus starts here.',
  teacher: 'Make every class count.',
  student: 'Make the most of your campus journey.',
};

@Component({
  selector: 'app-portal-dashboard',
  imports: [
    RouterLink,
    PageHeader,
    FormDrawer,
    DatePipe,
    StatCard,
    LoadingState,
    EmptyState,
    SectionCard,
  ],
  templateUrl: './portal-dashboard.html',
  styleUrl: './portal-dashboard.scss',
})
export class PortalDashboard {
  readonly portal = input.required<PortalType>();
  readonly heading = input.required<string>();
  readonly description = input.required<string>();
  readonly academicSession = input<string>();
  readonly calendar = input<CalendarEntry[] | null>();
  readonly calendarDescription = input.required<string>();
  readonly metrics = input.required<DashboardMetric[]>();

  protected readonly calendarOpen = signal(false);
  protected readonly greeting = computed(() => {
    const hour = Number(
      new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        hourCycle: 'h23',
        timeZone: 'Africa/Lagos',
      }).format(new Date()),
    );
    const period = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
    const name = this.authService.displayName();
    return name ? `Good ${period}, ${name}` : `Good ${period}`;
  });
  protected readonly bannerHeading = computed(() => bannerHeadings[this.portal()]);
  protected readonly workspace = computed(() => {
    const labels: Record<PortalType, string> = {
      admin: 'ADMIN PORTAL',
      teacher: 'TEACHER PORTAL',
      student: 'STUDENT PORTAL',
    };
    return labels[this.portal()];
  });
  protected readonly groups = computed(() =>
    portalNavigation[this.portal()].filter((group) => group.title !== 'Overview'),
  );
  protected readonly quickActions = computed(() =>
    this.groups().flatMap((group) => group.items.filter((item) => item.enabled)),
  );
  protected readonly upcomingGroups = computed(() =>
    this.groups()
      .map((group) => ({ ...group, items: group.items.filter((item) => !item.enabled) }))
      .filter((group) => group.items.length > 0),
  );

  constructor(private readonly authService: AuthService) {}
}
