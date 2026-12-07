import { DatePipe } from '@angular/common';
import { Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../shared/components/alert/alert';
import { LoadingState } from '../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { SectionCard } from '../../../../shared/components/section-card/section-card';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { CourseOfferingService } from '../../../admin/course-offerings/services/course-offering.service';
import { programmeTitle } from '../../../admin/programmes/programme-title';
import { ProgrammeService } from '../../../admin/programmes/services/programme.service';
import { SemesterService } from '../../../admin/semesters/services/semester.service';
import { StudentService } from '../../../admin/students/services/student.service';
import { studentName } from '../../../admin/students/models/student.model';
import { enrollmentTone } from '../../enrollment-views';
import { EnrollmentService } from '../../services/enrollment.service';

@Component({
  selector: 'app-enrollment-details',
  imports: [Alert, DatePipe, LoadingState, PageHeader, RouterLink, SectionCard, StatusBadge],
  templateUrl: './enrollment-details.html',
  styleUrl: './enrollment-details.scss',
})
export class EnrollmentDetails {
  protected readonly tone = enrollmentTone;
  protected readonly nameFor = studentName;
  protected readonly result;

  constructor(route: ActivatedRoute, enrollments: EnrollmentService, students: StudentService,
    offerings: CourseOfferingService, semesters: SemesterService, programmes: ProgrammeService) {
    this.result = toSignal(route.paramMap.pipe(
      map(params => Number(params.get('id'))), distinctUntilChanged(),
      switchMap(id => {
        if (!Number.isInteger(id) || id < 1 || id > 2147483647) return of('Enrollment not found.');
        return enrollments.getById(id).pipe(
          switchMap(enrollment => forkJoin({
            student: students.getById(enrollment.studentId).pipe(
              switchMap(student => programmes.getById(student.programmeId).pipe(
                map(programme => ({ ...student, programmeName: programmeTitle(programme) })),
                catchError(() => of(student)),
              )),
              catchError(() => of(null)),
            ),
            offering: offerings.getById(enrollment.courseOfferingId).pipe(catchError(() => of(null))),
            semester: semesters.getById(enrollment.semesterId).pipe(catchError(() => of(null))),
          }).pipe(map(details => ({ ...details, enrollment })))),
          catchError(error => of(error.status === 404 ? 'Enrollment not found.' : 'Could not load enrollment details.')),
          startWith(undefined),
        );
      }),
    ));
  }
}
