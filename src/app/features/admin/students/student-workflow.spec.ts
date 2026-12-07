import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { onTestFinished } from 'vitest';
import { AcademicSessionService } from '../academic-sessions/services/academic-session.service';
import { StudentDetails } from './pages/student-details/student-details';
import { StudentDirectory } from './pages/student-directory/student-directory';

const student = {
  id: 17, userId: 81, programmeId: 4, matricNumber: 'CSC/2026/001',
  firstName: 'Ada', lastName: 'Bello', email: 'ada@example.test', phoneNumber: '08012345678',
  programmeName: 'BSc Computing', level: 200, admissionYear: 2026, isActive: true,
  departmentId: 2, departmentName: 'Computer Science', facultyId: 3, facultyName: 'Science',
};
const page = { page: 1, pageSize: 10, totalPages: 2, totalCount: 11, students: [student] };
const programme = { id: 4, name: 'Computing', degreeType: 'BSc' };

describe('SchoolAdmin Students workflow', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'admin/students', component: StudentDirectory },
          { path: 'admin/students/:id', component: StudentDetails },
        ]),
        provideHttpClient(), provideHttpClientTesting(),
        { provide: AcademicSessionService, useValue: { latest: () => of(null), list: () => of([{ id: 8, name: '2026/2027' }]) } },
      ],
    });
  });

  function flushDirectory(http: HttpTestingController): void {
    http.expectOne(request => request.url === '/api/Programmes').flush({
      page: 1, totalPages: 1, programmes: [{ id: 4, name: 'Computing', degreeType: 'BSc' }],
    });
    const request = http.expectOne(request => request.url === '/api/Students' && request.method === 'GET');
    expect(request.request.params.get('programmeId')).toBe('4');
    expect(request.request.params.get('sortBy')).toBe('matricNumber');
    request.flush(page);
  }

  it('paginates attendance, displays full-scope totals and resets scoped filters', async () => {
    const harness = await RouterTestingHarness.create('/admin/students/17?view=attendance');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/Students/17').flush(student);
    TestBed.tick();
    http.expectOne('/api/Programmes/4').flush(programme);
    const root = harness.routeNativeElement!;
    const metadata = { page: 1, pageSize: 10, totalCount: 12, totalPages: 2 };
    const courses = [{ courseId: 4, courseCode: 'CSC201', courseName: 'Data Structures' }];
    const flushOptions = () => {
      http.expectOne(request => request.url === '/api/Students/17/enrollments')
        .flush({ ...metadata, totalPages: 1, enrollments: courses });
    };
    const expectAttendance = (page: string, session: string | null = null,
      semester: string | null = null, course: string | null = null) => {
      const request = http.expectOne(item => item.url === '/api/Students/17/attendance');
      expect(['page', 'academicSessionId', 'semesterId', 'courseId'].map(key => request.request.params.get(key)))
        .toEqual([page, session, semester, course]);
      return request;
    };
    const response = {
      ...metadata, statusCounts: { present: 11, absent: 1, late: 0 },
      attendances: [{ id: 1, ...courses[0], classTopic: 'Binary trees', classStartTime: '2026-11-01T10:00:00Z', status: 'Present' }],
    };
    const flushSemesters = (session: string | null) => {
      const request = http.expectOne(item => item.url === '/api/Semesters');
      expect(request.request.params.get('academicSessionId')).toBe(session);
      request.flush({ ...metadata, totalPages: 1, semesters: [{ id: 9, name: 'First semester', academicSessionName: '2026/2027' }] });
    };
    const change = (index: number, value: string) => {
      const select = root.querySelectorAll('select')[index];
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      TestBed.tick();
    };
    flushSemesters(null);
    flushOptions();
    expectAttendance('1').flush(response);
    harness.detectChanges();
    expect(root.querySelector('tbody')?.textContent).toContain('Binary trees');
    expect(Array.from(root.querySelectorAll('app-stat-card dd'), item => item.textContent?.trim())).toEqual(['11', '1', '0']);
    root.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click();
    TestBed.tick();
    expectAttendance('2').flush({ ...response, page: 2 });
    change(0, '8');
    flushSemesters('8');
    flushOptions();
    expectAttendance('1', '8').flush(response);
    harness.detectChanges();
    change(1, '9');
    flushOptions();
    expectAttendance('1', '8', '9').flush(response);
    harness.detectChanges();
    change(2, '4');
    expectAttendance('1', '8', '9', '4').flush({
      ...metadata, totalCount: 0, totalPages: 0, attendances: [], statusCounts: { present: 0, absent: 0, late: 0 },
    });
    harness.detectChanges();
    expect(root.textContent).toContain('No attendance records found');
    http.verify();
  });

  it('opens published results directly and renders every semester in the transcript', async () => {
    const harness = await RouterTestingHarness.create('/admin/students/17?view=results');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/Students/17').flush(student);
    TestBed.tick();
    http.expectOne('/api/Programmes/4').flush(programme);
    const transcript = {
      studentId: student.id, studentName: 'Ada Bello', matricNumber: student.matricNumber,
      programmeName: 'Computing', totalAttemptedCredits: 3, totalEarnedCredits: 0, cgpa: 0,
      totalPages: 2,
    };
    const term = {
      academicSessionName: '2026/2027', semesterName: 'First semester',
      semesterId: 1, attemptedCredits: 0, earnedCredits: 0, gpa: 0, courses: [],
    };
    const getPage = (value: string) => http.expectOne(request =>
      request.url === '/api/transcripts/students/17' && request.params.get('page') === value);
    getPage('1').flush({ ...transcript, page: 1, semesters: [term] });
    getPage('2').flush({
      ...transcript, page: 2, semesters: [{
        ...term, semesterId: 2, semesterName: 'Second semester',
        courses: [{ courseId: 3, courseCode: 'CSC201', courseName: 'Data Structures', creditUnits: 3, score: 0, grade: 'F', gradePoint: 0 }],
      }],
    });
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('tbody')?.textContent).toContain('Data Structures');
    expect(root.querySelector('select')?.value).toBe('2');
    Array.from(root.querySelectorAll('button')).find(button => button.textContent?.trim() === 'View transcript')!.click();
    harness.detectChanges();
    expect(root.querySelectorAll('app-data-table')).toHaveLength(2);
    expect(root.textContent).toContain('CGPA: 0.00');
    expect(root.textContent).toContain('Print transcript');
    expect(root.textContent).toContain('BSc Computing');
    http.verify();
  });

  it('applies combined server-side filters, including false, and resets pagination', async () => {
    const harness = await RouterTestingHarness.create('/admin/students?programmeId=4');
    const http = TestBed.inject(HttpTestingController);
    flushDirectory(http);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    root.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click();
    TestBed.tick();
    const second = http.expectOne(request => request.url === '/api/Students');
    expect(second.request.params.get('page')).toBe('2');
    second.flush({ ...page, page: 2 });
    harness.detectChanges();
    const query = root.querySelector<HTMLInputElement>('input[type="search"]')!;
    query.value = 'Ada';
    query.dispatchEvent(new Event('input', { bubbles: true }));
    const selects = root.querySelectorAll('select');
    for (const [index, value] of [[0, '200'], [1, '2026'], [2, 'false']] as const) {
      selects[index].value = value;
      selects[index].dispatchEvent(new Event('change', { bubbles: true }));
    }
    TestBed.tick();
    const filtered = http.expectOne(request => request.url === '/api/Students');
    const params = filtered.request.params;
    expect(['page', 'programmeId', 'searchTerm', 'level', 'admissionYear', 'isActive'].map(key => params.get(key)))
      .toEqual(['1', '4', 'Ada', '200', '2026', 'false']);
    filtered.flush({ ...page, students: [{ ...student, isActive: false }] });
    harness.detectChanges();
    expect(root.querySelector('a[href="/admin/students/17"]')?.textContent).toContain('Ada Bello');
    expect(root.querySelector('tbody')?.textContent).toContain('BSc Computing');
    expect(root.querySelector('tbody app-status-badge')?.textContent).toContain('Inactive');
    http.verify();
  });

  it('registers, routes to the student ID, edits only contact fields and changes both account statuses', async () => {
    const dialog = HTMLDialogElement.prototype;
    if (!dialog.showModal) {
      Object.defineProperties(dialog, {
        showModal: { configurable: true, value() {} }, close: { configurable: true, value() {} },
      });
      onTestFinished(() => {
        Reflect.deleteProperty(dialog, 'showModal');
        Reflect.deleteProperty(dialog, 'close');
      });
    }
    const harness = await RouterTestingHarness.create('/admin/students?programmeId=4');
    const http = TestBed.inject(HttpTestingController);
    flushDirectory(http);
    const render = () => { harness.detectChanges(); TestBed.tick(); };
    const button = (label: string, selector = 'button') =>
      Array.from(harness.routeNativeElement!.querySelectorAll<HTMLButtonElement>(selector))
        .find(item => item.textContent?.trim() === label)!;
    const fill = (id: string, value: string) => {
      const input = harness.routeNativeElement!.querySelector<HTMLInputElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const submit = () => harness.routeNativeElement!.querySelector('#student-editor')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    render();
    button('Register student').click();
    render();
    fill('student-first-name', student.firstName);
    fill('student-last-name', student.lastName);
    fill('student-email', student.email);
    fill('student-phone', student.phoneNumber);
    fill('student-password', 'Fixture-password-123');
    fill('student-admission-year', '2026');
    const level = harness.routeNativeElement!.querySelector<HTMLSelectElement>('#student-level')!;
    level.selectedIndex = 2;
    level.dispatchEvent(new Event('change', { bubbles: true }));
    render();
    const password = harness.routeNativeElement!.querySelector<HTMLInputElement>('#student-password')!;
    expect(password.type).toBe('password');
    submit();
    submit();
    const registration = http.expectOne({ method: 'POST', url: '/api/Students/register' });
    expect(registration.request.body).toEqual({
      firstName: 'Ada', lastName: 'Bello', email: student.email, phoneNumber: student.phoneNumber,
      password: 'Fixture-password-123', programmeId: 4, admissionYear: 2026, level: 200,
    });
    registration.flush({ detail: 'Email address already registered.' }, { status: 409, statusText: 'Conflict' });
    render();
    expect(harness.routeNativeElement?.textContent).toContain('Email address already registered.');
    expect(password.value).toBe('Fixture-password-123');
    submit();
    http.expectOne({ method: 'POST', url: '/api/Students/register' }).flush(student, { status: 201, statusText: 'Created' });
    expect(password.value).toBe('');
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/admin/students/17');
    http.expectOne('/api/Students/17').flush({ ...student, programmeName: 'Computing' });
    render();
    http.expectOne('/api/Programmes/4').flush(programme);
    render();
    expect(harness.routeNativeElement?.textContent).toContain('BSc Computing');
    expect(harness.routeNativeElement?.querySelector('app-toast')?.textContent).toContain(student.matricNumber);

    button('Edit student').click();
    render();
    fill('student-first-name', 'Adanna');
    submit();
    const update = http.expectOne({ method: 'PUT', url: '/api/Students/17/profile' });
    expect(update.request.body).toEqual({
      firstName: 'Adanna', lastName: 'Bello', email: student.email, phoneNumber: student.phoneNumber,
    });
    const updated = { ...student, firstName: 'Adanna' };
    update.flush(updated);
    render();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Adanna Bello');

    for (const [action, label, isActive] of [
      ['deactivate', 'Deactivate account', false], ['reactivate', 'Reactivate account', true],
    ] as const) {
      button(label).click();
      render();
      if (!isActive) expect(harness.routeNativeElement?.querySelector('app-confirm-dialog')?.textContent)
        .toContain('profile and academic records will be retained');
      button(label, 'app-confirm-dialog button').click();
      const request = http.expectOne({ method: 'PATCH', url: '/api/Students/17/' + action });
      expect(request.request.body).toBeNull();
      request.flush({ ...updated, isActive });
      render();
      expect(harness.routeNativeElement?.querySelector('app-page-header app-status-badge')?.textContent)
        .toContain(isActive ? 'Active' : 'Inactive');
    }
    http.verify();
  });
});
