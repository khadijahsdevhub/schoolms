import { Component, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

import { DashboardMetric } from '../../../shared/components/portal-dashboard/dashboard.model';
import { PortalDashboard } from '../../../shared/components/portal-dashboard/portal-dashboard';
import { AcademicSessionService } from '../academic-sessions/services/academic-session.service';
import { StudentService } from '../students/services/student.service';
import { TeacherService } from '../teachers/services/teacher.service';
import { CourseService } from '../courses/services/course.service';
import { EnrollmentService } from '../../enrollments/services/enrollment.service';

@Component({
  selector: 'app-admin-dashboard',
  imports: [PortalDashboard],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class AdminDashboard {
  private readonly sessions;
  protected readonly calendar;
  protected readonly academicSession;
  protected readonly metrics;

  constructor(
    sessionService: AcademicSessionService,
    students: StudentService,
    teachers: TeacherService,
    courses: CourseService,
    enrollments: EnrollmentService,
  ) {
    this.sessions = toSignal(sessionService.latest().pipe(catchError(() => of(null))));
    this.calendar = computed(() => {
      const sessions = this.sessions();
      return sessions == null
        ? sessions
        : [{
            title: sessions.name,
            start: sessions.startDate,
            end: sessions.endDate,
            dateOnly: true,
          }];
    });
    this.academicSession = computed(() => {
      const sessions = this.sessions();
      if (sessions === undefined) return undefined;
      return sessions?.name ?? 'Academic session unavailable';
    });
    const studentCount = toSignal(students.count().pipe(catchError(() => of(null))));
    const teacherCount = toSignal(teachers.activeCount().pipe(catchError(() => of(null))));
    const courseCount = toSignal(courses.count().pipe(catchError(() => of(null))));
    const enrollmentCount = toSignal(enrollments.count().pipe(catchError(() => of(null))));
    this.metrics = computed<DashboardMetric[]>(() => [
      { label: 'Total students', icon: 'fa-solid fa-users', value: studentCount() },
      { label: 'Active teachers', icon: 'fa-solid fa-person-chalkboard', value: teacherCount() },
      { label: 'Courses', icon: 'fa-solid fa-book', value: courseCount() },
      { label: 'Enrollments', icon: 'fa-solid fa-list-check', value: enrollmentCount() },
    ]);
  }
}
