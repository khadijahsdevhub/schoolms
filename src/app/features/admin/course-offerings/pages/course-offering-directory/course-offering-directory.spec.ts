import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { onTestFinished } from 'vitest';

import { AcademicSessionService } from '../../../academic-sessions/services/academic-session.service';
import { CourseOfferingDetails } from '../course-offering-details/course-offering-details';
import { CourseOfferingOverview } from '../course-offering-overview/course-offering-overview';
import { SemesterDetails } from '../../../semesters/pages/semester-details/semester-details';
import { SemesterDirectory } from '../../../semesters/pages/semester-directory/semester-directory';
import { CourseOfferingDirectory } from './course-offering-directory';

describe('Course Offering Directory', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'admin/course-offerings', component: CourseOfferingDirectory },
          { path: 'admin/course-offerings/overview', component: CourseOfferingOverview },
          { path: 'admin/course-offerings/:id', component: CourseOfferingDetails },
          { path: 'admin/semesters/directory', component: SemesterDirectory },
          { path: 'admin/semesters/:id', component: SemesterDetails },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AcademicSessionService, useValue: { latest: () => of(null), list: () => of([
          { id: 3, name: '2026/2027', startDate: '2000-01-01', endDate: '2099-01-01' },
          { id: 4, name: '2027/2028', startDate: '2100-01-01', endDate: '2101-01-01' },
        ]) } },
      ],
    });
  });

  function flushDirectoryLookups(http: HttpTestingController): void {
    http.expectOne(req => req.url === '/api/Departments').flush({
      page: 1, totalPages: 1, departments: [{ id: 2, name: 'Computer Science' }],
    });
    http.expectOne(req => req.url === '/api/Teachers').flush({
      page: 1, totalPages: 1, teachers: [{ id: 7, firstName: 'Amina', lastName: 'Bello' }],
    });
  }

  it('waits for a semester in Semester view and lists across terms in All offerings', async () => {
    const harness = await RouterTestingHarness.create('/admin/course-offerings');
    const http = TestBed.inject(HttpTestingController);
    flushDirectoryLookups(http);
    http.expectOne(req => req.url === '/api/Courses').flush({ page: 1, totalPages: 0, courses: [] });
    http.expectOne(req => req.url === '/api/Semesters').flush({
      page: 1, totalPages: 1, semesters: [
        { id: 9, name: 'First semester', academicSessionId: 3, academicSessionName: '2026/2027' },
      ],
    });
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.textContent).toContain('Select an academic session and semester to view offerings.');
    http.expectNone(req => req.url === '/api/CourseOfferings');

    await harness.navigateByUrl('/admin/course-offerings?semesterId=9');
    const scoped = http.expectOne(req => req.url === '/api/CourseOfferings');
    expect(scoped.request.params.get('academicSessionId')).toBe('3');
    expect(scoped.request.params.get('semesterId')).toBe('9');
    const empty = { page: 1, pageSize: 10, totalPages: 0, totalCount: 0, courseOfferings: [] };
    scoped.flush(empty);

    await harness.navigateByUrl('/admin/course-offerings?mode=all');
    const unscoped = http.expectOne(req => req.url === '/api/CourseOfferings');
    expect(unscoped.request.params.has('semesterId')).toBe(false);
    expect(unscoped.request.params.has('academicSessionId')).toBe(false);
    unscoped.flush(empty);
    harness.detectChanges();
    expect(root.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].checked).toBe(true);
    http.verify();
  });

  it('keeps the deep-linked course across pages and resets to page one when sorting', async () => {
    const harness = await RouterTestingHarness.create('/admin/course-offerings?courseId=5&semesterId=9&departmentId=2&teacherId=7&searchTerm=CSC');
    const http = TestBed.inject(HttpTestingController);
    flushDirectoryLookups(http);
    http.expectOne(req => req.url === '/api/Courses').flush({
      page: 1, totalPages: 1, courses: [{ id: 5, code: 'CSC101', name: 'Algorithms' }],
    });
    http.expectOne(req => req.url === '/api/Semesters').flush({
      page: 1, totalPages: 1, semesters: [
        { id: 9, name: 'First semester', academicSessionId: 3, academicSessionName: '2026/2027' },
      ],
    });

    const flushPage = (page: number, sortBy: string) => {
      const request = http.expectOne(req => req.url === '/api/CourseOfferings');
      expect(request.request.params.get('courseId')).toBe('5');
      expect(request.request.params.get('semesterId')).toBe('9');
      expect(request.request.params.get('departmentId')).toBe('2');
      expect(request.request.params.get('teacherId')).toBe('7');
      expect(request.request.params.get('searchTerm')).toBe('CSC');
      expect(request.request.params.get('page')).toBe(String(page));
      expect(request.request.params.get('sortBy')).toBe(sortBy);
      request.flush({
        page, pageSize: 10, totalPages: 2, totalCount: 11,
        courseOfferings: [{
          id: 1, courseId: 5, courseName: 'Algorithms', courseCode: 'CSC101',
          departmentName: 'Computer Science', activeEnrollmentCount: 0, academicSessionName: '2026/2027',
          semesterName: 'First semester', teacherName: 'Amina Bello',
        }],
      });
      harness.detectChanges();
    };
    flushPage(1, 'courseName');
    const root = harness.routeNativeElement!;
    expect(root.querySelector<HTMLSelectElement>('select')?.value).toBe('5');
    expect(root.textContent).toContain('Amina Bello');
    expect(root.querySelector('a[href="/admin/course-offerings/1"]')?.textContent).toContain('Algorithms');
    const clickButton = (label: string) => {
      Array.from(root.querySelectorAll('button')).find(button =>
        (button.getAttribute('aria-label') ?? button.textContent?.trim()) === label,
      )!.click();
      TestBed.tick();
    };
    clickButton('Next page');
    flushPage(2, 'courseName');
    clickButton('Assigned instructor');
    flushPage(1, 'teacherName');
    clickButton('Active enrollments');
    flushPage(1, 'activeEnrollmentCount');
    clickButton('Next page');
    flushPage(2, 'activeEnrollmentCount');
    const search = root.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value = 'Algorithms';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await harness.fixture.whenStable();
    const searchRequest = http.expectOne(req => req.url === '/api/CourseOfferings');
    expect(searchRequest.request.params.get('page')).toBe('1');
    expect(searchRequest.request.params.get('searchTerm')).toBe('Algorithms');
    searchRequest.flush({ page: 1, pageSize: 10, totalPages: 0, totalCount: 0, courseOfferings: [] });

    const session = root.querySelectorAll('select')[1];
    const selectSession = async (sessionId: string, semesterId: string | null) => {
      session.value = sessionId;
      session.dispatchEvent(new Event('change', { bubbles: true }));
      await harness.fixture.whenStable();
      const request = http.expectOne(req => req.url === '/api/CourseOfferings');
      expect(request.request.params.get('academicSessionId')).toBe(sessionId);
      expect(request.request.params.get('semesterId')).toBe(semesterId);
      request.flush({ page: 1, pageSize: 10, totalPages: 0, totalCount: 0, courseOfferings: [] });
      harness.detectChanges();
    };
    await selectSession('3', '9');
    await selectSession('4', null);
    http.verify();
  });

  it('loads scoped offering details and shows zero class sessions', async () => {
    const harness = await RouterTestingHarness.create('/admin/course-offerings/1');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/CourseOfferings/1').flush({
      id: 1, courseId: 5, courseName: 'Algorithms', teacherName: 'Amina Bello', activeEnrollmentCount: 0,
      semesterId: 9, semesterName: 'First semester', academicSessionName: '2026/2027',
    });
    http.expectOne('/api/Courses/5').flush({
      code: 'CSC101', creditUnits: 3, departmentId: 2, departmentName: 'Computer Science',
    });
    http.expectOne('/api/Semesters/9').flush({
      enrollmentStartDate: '2026-10-12T00:00:00', enrollmentEndDate: '2026-10-23T00:00:00',
    });
    const count = http.expectOne(request => request.url === '/api/ClassSessions');
    expect(count.request.params.get('courseOfferingId')).toBe('1');
    expect(count.request.params.get('pageSize')).toBe('1');
    count.flush({ totalCount: 0 });
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('h1')?.textContent).toContain('CSC101 · Algorithms');
    expect(root.querySelector('a[href="/admin/departments/2"]')?.textContent).toContain('Computer Science');
    expect(root.textContent).toContain('Oct 12, 2026');
    const cards = Array.from(root.querySelectorAll('app-stat-card dd'), detail => detail.textContent?.trim());
    expect(cards).toEqual(['0', '0', '3']);

    await harness.navigateByUrl('/admin/course-offerings/1?view=class-sessions&page=2');
    const sessions = http.expectOne(request => request.url === '/api/ClassSessions');
    expect(sessions.request.params.get('courseOfferingId')).toBe('1');
    expect(sessions.request.params.get('page')).toBe('2');
    expect(sessions.request.params.get('sortBy')).toBe('startTime');
    sessions.flush({
      page: 2, pageSize: 10, totalPages: 2, totalCount: 11,
      classSessions: [{ id: 44, topic: 'Sorting algorithms', startTime: '2026-10-12T10:00:00', endTime: '2026-10-12T11:00:00' }],
    });
    harness.detectChanges();
    expect(root.querySelector('app-data-table')?.textContent).toContain('Sorting algorithms');
    expect(root.querySelector('app-pagination')?.textContent).toContain('Page 2 of 2');

    await harness.navigateByUrl('/admin/course-offerings/1?view=enrollments&page=2');
    const roster = http.expectOne(request => request.url === '/api/Enrollments');
    expect(roster.request.params.get('courseOfferingId')).toBe('1');
    expect(roster.request.params.get('page')).toBe('2');
    expect(roster.request.params.has('status')).toBe(false);
    roster.flush({
      page: 2, pageSize: 10, totalCount: 13, totalPages: 2,
      enrollments: ['Enrolled', 'Dropped', 'Completed'].map((status, index) => ({
        id: index + 1, studentName: 'Ada Bello', matricNumber: 'CSC001', enrollmentDate: '2026-10-12', status,
      })),
    });
    harness.detectChanges();
    expect(Array.from(root.querySelectorAll('tbody app-status-badge'), badge => badge.textContent?.trim()))
      .toEqual(['Enrolled', 'Dropped', 'Completed']);
    http.verify();
  });

  it('shows empty overview charts and sends all selected overview filters', async () => {
    const harness = await RouterTestingHarness.create('/admin/course-offerings/overview');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(req => req.url === '/api/Departments').flush({
      page: 1, totalPages: 1, departments: [{ id: 2, name: 'Computer Science' }],
    });
    http.expectOne(req => req.url === '/api/Semesters').flush({
      page: 1, totalPages: 1, semesters: [
        { id: 9, name: 'First semester', academicSessionId: 3, academicSessionName: '2026/2027' },
      ],
    });
    const empty = {
      scope: {}, breakdown: [],
      totals: { offeringCount: 0, distinctCourseCount: 0, distinctTeacherCount: 0, activeEnrollmentCount: 0 },
    };
    http.expectOne('/api/CourseOfferings/overview').flush(empty);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(Array.from(root.querySelectorAll('app-stat-card dd'), item => item.textContent?.trim()))
      .toEqual(['0', '0', '0', '0']);
    expect(root.querySelectorAll('app-metric-bars')).toHaveLength(2);
    expect(root.querySelector('app-metric-bars')?.textContent).toContain('No records to display.');

    const select = (index: number, value: string) => {
      const control = root.querySelectorAll('select')[index];
      control.value = value;
      control.dispatchEvent(new Event('change', { bubbles: true }));
      TestBed.tick();
    };
    select(0, '3');
    http.expectOne('/api/CourseOfferings/overview?academicSessionId=3').flush(empty);
    select(1, '9');
    http.expectOne('/api/CourseOfferings/overview?academicSessionId=3&semesterId=9').flush(empty);
    select(2, '2');
    http.expectOne('/api/CourseOfferings/overview?academicSessionId=3&semesterId=9&departmentId=2').flush({
      ...empty, breakdown: [{ departmentId: 2, departmentName: 'Computer Science', offeringCount: 2, activeEnrollmentCount: 5 }],
    });
    harness.detectChanges();
    expect(root.querySelector('app-metric-bars')?.textContent).toContain('Computer Science');
    expect(root.querySelector('a.ui-button')?.getAttribute('href')).toContain('semesterId=9');
    http.verify();
  });

  it('links semester details to the filtered offerings directory', async () => {
    const harness = await RouterTestingHarness.create('/admin/semesters/9');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/Semesters/9').flush({
      id: 9, name: 'First semester', academicSessionId: 3, academicSessionName: '2026/2027',
      startDate: '2026-10-01', endDate: '2027-02-01',
    });
    harness.detectChanges();
    const directoryLink = Array.from(harness.routeNativeElement!.querySelectorAll('a'))
      .find(link => link.textContent?.includes('View offerings'));
    expect(directoryLink?.getAttribute('href')).toBe('/admin/course-offerings?mode=semester&semesterId=9&academicSessionId=3');
    expect(harness.routeNativeElement?.querySelector('a[href="/admin/academic-sessions/3"]')).toBeTruthy();
    await harness.navigateByUrl('/admin/semesters/9?view=offerings&page=2&departmentId=2&teacherId=7&programmeId=4&searchTerm=Amina');
    flushDirectoryLookups(http);
    http.expectOne(request => request.url === '/api/Programmes').flush({
      page: 1, totalPages: 1, programmes: [{ id: 4, name: 'Computing', degreeType: 'BSc' }],
    });
    const offerings = http.expectOne(request => request.url === '/api/CourseOfferings');
    expect(offerings.request.params.get('semesterId')).toBe('9');
    expect(offerings.request.params.get('page')).toBe('2');
    expect(offerings.request.params.get('departmentId')).toBe('2');
    expect(offerings.request.params.get('teacherId')).toBe('7');
    expect(offerings.request.params.get('programmeId')).toBe('4');
    expect(offerings.request.params.get('searchTerm')).toBe('Amina');
    offerings.flush({ page: 2, pageSize: 10, totalCount: 11, totalPages: 2, courseOfferings: [{
      id: 5, courseName: 'Algorithms', teacherId: 7, teacherName: 'Amina Bello', activeEnrollmentCount: 0,
    }] });
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('a[href="/admin/teachers/7"]')?.textContent).toContain('Amina Bello');
    expect(harness.routeNativeElement?.querySelector('app-pagination')?.textContent).toContain('Page 2 of 2');
    expect(harness.routeNativeElement?.textContent).toContain('BSc Computing');
    const search = harness.routeNativeElement!.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value = 'Computer Science';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await harness.fixture.whenStable();
    const changed = http.expectOne(request => request.url === '/api/CourseOfferings');
    expect(changed.request.params.get('page')).toBe('1');
    expect(changed.request.params.get('searchTerm')).toBe('Computer Science');
    expect(changed.request.params.get('programmeId')).toBe('4');
    changed.flush({ page: 1, pageSize: 10, totalCount: 0, totalPages: 0, courseOfferings: [] });
    http.verify();
  });

  it('assigns a curriculum position to an existing semester and shows a blocked deletion', async () => {
    const prototype = HTMLDialogElement.prototype;
    if (!prototype.showModal) {
      Object.defineProperties(prototype, {
        showModal: { configurable: true, value() {} },
        close: { configurable: true, value() {} },
      });
      onTestFinished(() => {
        Reflect.deleteProperty(prototype, 'showModal');
        Reflect.deleteProperty(prototype, 'close');
      });
    }
    const harness = await RouterTestingHarness.create('/admin/semesters/9');
    const http = TestBed.inject(HttpTestingController);
    const record = {
      id: 9, name: '2026/2027 First Semester', academicSessionId: 3, academicSessionName: '2026/2027',
      startDate: '2026-10-01T08:00:00', endDate: '2027-02-01T17:00:00',
      enrollmentStartDate: '2026-09-01T08:00:00', enrollmentEndDate: '2026-09-30T17:00:00',
      semesterPosition: null,
    };
    http.expectOne('/api/Semesters/9').flush(record);
    const render = () => { harness.detectChanges(); TestBed.tick(); };
    const button = (label: string) => Array.from(harness.routeNativeElement!.querySelectorAll('button'))
      .find(item => item.textContent?.trim() === label)!;
    render();
    expect(harness.routeNativeElement?.textContent).toContain('Unassigned');
    button('Edit semester').click();
    render();
    const position = harness.routeNativeElement!.querySelector<HTMLSelectElement>('#new-semester-position')!;
    position.selectedIndex = 1;
    position.dispatchEvent(new Event('change', { bubbles: true }));
    render();
    harness.routeNativeElement!.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const update = http.expectOne({ method: 'PUT', url: '/api/Semesters/9' });
    expect(update.request.body.semesterPosition).toBe(1);
    expect(update.request.body.startDate).toBe('2026-10-01T08:00:00.000Z');
    const saved = { ...record, semesterPosition: 1 };
    update.flush(saved);
    render();
    expect(harness.routeNativeElement?.querySelector('app-semester-create')).toBeNull();
    expect(harness.routeNativeElement?.querySelector('app-section-card dd:last-child')?.parentElement?.textContent)
      .toContain('Semester dates');
    expect(harness.routeNativeElement?.textContent).not.toContain('Unassigned');

    await harness.navigateByUrl('/admin/semesters/directory');
    http.expectOne(req => req.url === '/api/Semesters').flush({
      page: 1, pageSize: 10, totalCount: 1, totalPages: 1, semesters: [saved],
    });
    render();
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('button[aria-label="Delete"]')!.click();
    render();
    button('Delete semester').click();
    http.expectOne({ method: 'DELETE', url: '/api/Semesters/9' }).flush(
      { detail: 'This semester cannot be deleted because it has course offerings.' },
      { status: 409, statusText: 'Conflict' },
    );
    render();
    expect(harness.routeNativeElement?.querySelector('app-confirm-dialog')?.textContent)
      .toContain('This semester cannot be deleted because it has course offerings.');
    expect(harness.routeNativeElement?.querySelector('app-confirm-dialog button')?.textContent?.trim()).toBe('Close');
    expect(harness.routeNativeElement?.querySelector('a[href="/admin/semesters/9"]')).toBeTruthy();
    http.verify();
  });

  it('creates eligible offerings in bulk and preserves selections after a conflict', async () => {
    const prototype = HTMLDialogElement.prototype;
    if (!prototype.showModal) {
      Object.defineProperties(prototype, {
        showModal: { configurable: true, value() {} },
        close: { configurable: true, value() {} },
      });
      onTestFinished(() => {
        Reflect.deleteProperty(prototype, 'showModal');
        Reflect.deleteProperty(prototype, 'close');
      });
    }
    const harness = await RouterTestingHarness.create('/admin/course-offerings?courseId=5');
    const http = TestBed.inject(HttpTestingController);
    flushDirectoryLookups(http);
    const firstPage = { page: 1, pageSize: 10, totalPages: 0, totalCount: 0, courseOfferings: [] };
    http.expectOne(req => req.url === '/api/CourseOfferings').flush(firstPage);
    http.expectOne(req => req.url === '/api/Courses').flush({
      page: 1, totalPages: 1, courses: [{ id: 5, code: 'CSC101', name: 'Algorithms', departmentId: 2 }],
    });
    http.expectOne(req => req.url === '/api/Semesters').flush({
      page: 1, totalPages: 1,
      semesters: [{ id: 9, name: 'Autumn term', semesterPosition: 1, academicSessionId: 3, academicSessionName: '2026/2027',
        startDate: '2000-01-01', endDate: '2099-01-01' }],
    });
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    const button = (label: string) =>
      Array.from(root.querySelectorAll('button')).find(item => item.textContent?.trim() === label)!;
    button('New offerings').click();
    harness.detectChanges();
    http.expectOne(req => req.url === '/api/Programmes').flush({
      page: 1, totalPages: 1, programmes: [{ id: 4, code: 'CS', name: 'Computing', degreeType: 'BSc' }],
    });
    const render = () => { harness.detectChanges(); TestBed.tick(); };
    const select = (selector: string, index: number) => {
      const control = root.querySelector<HTMLSelectElement>(selector)!;
      control.selectedIndex = index;
      control.dispatchEvent(new Event('change', { bubbles: true }));
      render();
    };
    render();
    expect(root.querySelector<HTMLSelectElement>('[formControlName="semesterId"]')?.selectedOptions[0]?.textContent)
      .toContain('Autumn term');
    expect(root.querySelector<HTMLInputElement>('#bulk-offering-form input[readonly]')?.value).toBe('First semester');
    const search = root.querySelector<HTMLInputElement>('app-bulk-offering-editor input[type="search"]')!;
    search.value = 'CS';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    render();
    button('BSc Computing').click();
    render();
    http.expectOne('/api/Programmes/4/curriculum').flush({
      isConfigured: true, validSlots: [{ level: 200, studyYear: null, semesterPosition: 1 }],
    });
    render();
    select('[formControlName="period"]', 1);
    const candidates = http.expectOne(req => req.url === '/api/CourseOfferings/curriculum');
    expect(candidates.request.params.get('semesterId')).toBe('9');
    expect(candidates.request.params.get('semesterPosition')).toBe('1');
    expect(candidates.request.params.get('level')).toBe('200');
    candidates.flush({ isConfigured: true, courses: [
      { courseId: 5, code: 'CSC101', name: 'Algorithms', departmentId: 2, classification: 'Compulsory', offeringId: null },
      { courseId: 6, code: 'STA101', name: 'Statistics', departmentId: 4, classification: 'Elective', offeringId: null },
      { courseId: 8, code: 'CSC102', name: 'Computing', departmentId: 2, classification: 'Compulsory', offeringId: 12 },
    ] });
    render();
    for (const [departmentId, id] of [[2, 7], [4, 9]]) {
      const teachers = http.expectOne(req => req.url === '/api/Teachers/department/' + departmentId);
      expect(teachers.request.params.get('isActive')).toBe('true');
      teachers.flush({ page: 1, totalPages: 1, teachers: [{ id, firstName: 'Amina', lastName: 'Bello' }] });
    }
    render();
    expect(root.querySelector<HTMLInputElement>('[aria-label="Schedule CSC101"]')?.checked).toBe(true);
    expect(root.querySelector<HTMLInputElement>('[aria-label="Schedule CSC102"]')?.disabled).toBe(true);
    root.querySelector<HTMLInputElement>('[aria-label="Schedule STA101"]')!.click();
    render();
    select('[aria-label="Instructor for CSC101"]', 1);
    select('[aria-label="Instructor for STA101"]', 1);
    const submit = (courses: { courseId: number; teacherId: number }[]) => {
      expect(button('Create offerings').disabled).toBe(false);
      root.querySelector('#bulk-offering-form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      const request = http.expectOne({ url: '/api/CourseOfferings/bulk', method: 'POST' });
      expect(request.request.body).toEqual({ programmeId: 4, semesterId: 9, semesterPosition: 1, level: 200, courses });
      return request;
    };
    submit([{ courseId: 5, teacherId: 7 }, { courseId: 6, teacherId: 9 }])
      .flush({ detail: 'This offering already exists.', courseIds: [5] }, { status: 409, statusText: 'Conflict' });
    harness.detectChanges();
    expect(root.textContent).toContain('This offering already exists.');
    expect(root.textContent).toContain('Needs review');
    root.querySelector<HTMLInputElement>('[aria-label="Schedule CSC101"]')!.click();
    render();
    expect(root.querySelector<HTMLSelectElement>('[aria-label="Instructor for STA101"]')?.value).toBe('9');
    submit([{ courseId: 6, teacherId: 9 }]).flush([{ id: 1 }], { status: 201, statusText: 'Created' });
    TestBed.tick();
    http.expectOne(req => req.url === '/api/CourseOfferings' && req.method === 'GET').flush(firstPage);
    harness.detectChanges();
    expect(root.querySelector('app-bulk-offering-editor')).toBeNull();
    http.verify();
  });
});
