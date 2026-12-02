import { Component, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

import { DashboardMetric } from '../../../shared/components/portal-dashboard/dashboard.model';
import { PortalDashboard } from '../../../shared/components/portal-dashboard/portal-dashboard';
import { ClassSessionService } from '../../class-sessions/services/class-session.service';

@Component({
  selector: 'app-teacher-dashboard',
  imports: [PortalDashboard],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class TeacherDashboard {
  protected readonly calendar;
  protected readonly metrics;

  constructor(sessions: ClassSessionService) {
    this.calendar = toSignal(sessions.upcoming().pipe(catchError(() => of(null))));
    this.metrics = computed<DashboardMetric[]>(() => {
      const upcoming = this.calendar();
      return [
        { label: 'Assigned courses', icon: 'fa-solid fa-book', value: null },
        {
          label: 'Upcoming classes',
          icon: 'fa-solid fa-calendar-days',
          value: upcoming == null ? upcoming : upcoming.length,
        },
        { label: 'My students', icon: 'fa-solid fa-users', value: null },
        { label: 'Attendance rate', icon: 'fa-solid fa-clipboard-user', value: null },
      ];
    });
  }
}
