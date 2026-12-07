import { DatePipe } from '@angular/common';
import { Component, computed, input, signal, viewChild, TemplateRef } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, Observable, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableCellContext, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { AcademicSessionService } from '../../../academic-sessions/services/academic-session.service';
import { SemesterService } from '../../../semesters/services/semester.service';
import { StudentAttendancePage, StudentEnrollmentsPage } from '../../models/student-academic-record.model';
import { StudentService } from '../../services/student.service';
import { studentError } from '../../student-error';

interface RecordRow {
  id: number;
  courseCode: string;
  courseName: string;
  context: string;
  date: string;
  status: string;
}

@Component({
  selector: 'app-student-academic-records',
  imports: [Alert, DataTable, DatePipe, Pagination, RouterLink, SectionCard, StatCard, StatusBadge],
  templateUrl: './student-academic-records.html',
  styleUrl: './student-academic-records.scss',
})
export class StudentAcademicRecords {
  readonly studentId = input.required<number>();
  readonly mode = input.required<'enrollments' | 'attendance'>();
  protected readonly isAttendance = computed(() => this.mode() === 'attendance');
  protected readonly heading = computed(() => this.isAttendance() ? 'Attendance' : 'Enrollments');
  protected readonly academicSessionId = signal<number | undefined>(undefined);
  protected readonly semesterId = signal<number | undefined>(undefined);
  protected readonly courseId = signal<number | undefined>(undefined);
  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly rowKey = (row: RecordRow) => row.id;
  private readonly dateCell = viewChild<TemplateRef<TableCellContext<RecordRow>>>('dateCell');
  private readonly statusCell = viewChild<TemplateRef<TableCellContext<RecordRow>>>('statusCell');
  private readonly term = computed(() => ({
    ...(this.academicSessionId() ? { academicSessionId: this.academicSessionId() } : {}),
    ...(this.semesterId() ? { semesterId: this.semesterId() } : {}),
  }));
  protected readonly columns = computed<readonly TableColumn<RecordRow>[]>(() => [
    { key: 'courseCode', label: 'Code' },
    { key: 'courseName', label: 'Course', rowHeader: true },
    { key: 'context', label: this.isAttendance() ? 'Class session' : 'Academic session · Semester' },
    { key: 'date', label: this.isAttendance() ? 'Class date' : 'Enrolled on', template: this.dateCell() },
    { key: 'status', label: 'Status', template: this.statusCell() },
  ]);
  protected readonly sessions;
  protected readonly semesters;
  protected readonly courses;
  protected readonly result;

  constructor(students: StudentService, sessions: AcademicSessionService, semesters: SemesterService) {
    this.sessions = toSignal(sessions.list().pipe(catchError(() => of(null))));
    this.semesters = toSignal(toObservable(this.academicSessionId).pipe(
      switchMap(id => semesters.list(id).pipe(catchError(() => of(null)), startWith(undefined))),
    ));
    this.courses = toSignal(toObservable(computed(() => this.isAttendance()
      ? { id: this.studentId(), term: this.term() } : null)).pipe(
      switchMap(scope => scope
        ? students.enrollmentCourses(scope.id, scope.term).pipe(catchError(() => of(null)), startWith(undefined))
        : of([])),
    ));

    const query = computed(() => ({
      id: this.studentId(), attendance: this.isAttendance(), term: this.term(), courseId: this.courseId(),
      page: this.page(), pageSize: this.pageSize(),
    }));
    this.result = toSignal(toObservable(query).pipe(switchMap(({ id, attendance, term, courseId, page, pageSize }) => {
      const request: Observable<StudentAttendancePage | StudentEnrollmentsPage> = attendance
        ? students.attendance(id, page, pageSize, { ...term, ...(courseId ? { courseId } : {}) })
        : students.enrollments(id, page, pageSize, term);
      return request.pipe(map(response => {
        if ('attendances' in response) {
          return {
            ...response,
            rows: response.attendances.map(row => ({ ...row, context: row.classTopic, date: row.classStartTime })),
          };
        }
        return {
          ...response,
          statusCounts: undefined,
          rows: response.enrollments.map(row => ({
            ...row, context: row.academicSessionName + ' · ' + row.semesterName, date: row.enrollmentDate,
          })),
        };
      }), catchError(error => of(studentError(error, 'Could not load student academic records.'))), startWith(undefined));
    })));
  }

  protected selectSession(value: string): void {
    this.academicSessionId.set(Number(value) || undefined);
    this.selectSemester('');
  }

  protected selectSemester(value: string): void {
    this.semesterId.set(Number(value) || undefined);
    this.selectCourse('');
  }

  protected selectCourse(value: string): void {
    this.courseId.set(Number(value) || undefined);
    this.page.set(1);
  }

  protected resize(pageSize: number): void {
    this.pageSize.set(pageSize);
    this.page.set(1);
  }
}
