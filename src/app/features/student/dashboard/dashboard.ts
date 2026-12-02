import { Component, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

import { DashboardMetric } from '../../../shared/components/portal-dashboard/dashboard.model';
import { PortalDashboard } from '../../../shared/components/portal-dashboard/portal-dashboard';
import { ClassSessionService } from '../../class-sessions/services/class-session.service';
import { EnrollmentService } from '../../enrollments/services/enrollment.service';
import { StudentProgressService } from '../academic-progress/services/student-progress.service';

@Component({
  selector: 'app-student-dashboard',
  imports: [PortalDashboard],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class StudentDashboard {
  protected readonly calendar;
  protected readonly metrics;

  constructor(
    sessions: ClassSessionService,
    enrollments: EnrollmentService,
    progress: StudentProgressService,
  ) {
    this.calendar = toSignal(sessions.upcoming().pipe(catchError(() => of(null))));
    const enrolled = toSignal(enrollments.myActiveCount().pipe(catchError(() => of(null))));
    const academicProgress = toSignal(progress.mine().pipe(catchError(() => of(null))));
    this.metrics = computed<DashboardMetric[]>(() => {
      const record = academicProgress();
      const upcoming = this.calendar();
      return [
        { label: 'Active enrollments', icon: 'fa-solid fa-book-open', value: enrolled() },
        {
          label: 'Upcoming classes',
          icon: 'fa-solid fa-calendar-days',
          value: upcoming == null ? upcoming : upcoming.length,
        },
        {
          label: 'Earned credits',
          icon: 'fa-solid fa-award',
          value: record == null ? record : record.earnedCredits,
        },
        {
          label: 'Current CGPA',
          icon: 'fa-solid fa-chart-line',
          value: record == null ? record : record.cgpa,
          format: '1.2-2',
        },
      ];
    });
  }
}
