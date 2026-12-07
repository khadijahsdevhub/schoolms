import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { onTestFinished, vi } from 'vitest';

import { App } from './app';
import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';
import { UserRole } from './core/auth/user-role';
import { ConfirmDialog } from './shared/components/confirm-dialog/confirm-dialog';
import { portalNavigation } from './shared/config/portal-navigation.config';

function shimNativeDialog(): void {
  const dialogPrototype = HTMLDialogElement.prototype;
  if (!dialogPrototype.showModal) {
    // jsdom renders dialog markup but does not implement its top-layer methods.
    Object.defineProperties(dialogPrototype, {
      showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true; } },
      close: { configurable: true, value(this: HTMLDialogElement) { this.open = false; } },
    });
    onTestFinished(() => {
      Reflect.deleteProperty(dialogPrototype, 'showModal');
      Reflect.deleteProperty(dialogPrototype, 'close');
    });
  }
}

function facultyRequest(http: HttpTestingController, page = 1, pageSize = 10, sortBy = 'name', sortDescending = false) {
  return http.expectOne(request =>
    request.url === '/api/Faculties' && request.method === 'GET' &&
    request.params.get('page') === String(page) && request.params.get('pageSize') === String(pageSize) &&
    request.params.get('sortBy') === sortBy && request.params.get('sortDescending') === String(sortDescending),
  );
}

function facultyPage(rows: readonly { id: number; name: string; code: string }[], page = 1, pageSize = 10, totalCount = rows.length) {
  return {
    page, pageSize, totalCount, totalPages: Math.ceil(totalCount / pageSize),
    faculties: rows.map(row => ({ departmentCount: row.id === 1 ? 1 : 0, teacherCount: row.id, studentCount: row.id * 10, ...row })),
  };
}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it.each([
    ['/admin', UserRole.SchoolAdmin],
    ['/teacher', UserRole.Teacher],
    ['/student', UserRole.Student],
  ])('renders profile and appearance settings under %s', async (path, role) => {
    const user = { username: 'taylor@example.test', role, isAuthenticated: true, permission: null,
      firstName: 'Taylor', lastName: 'Morgan' };
    const auth = TestBed.inject(AuthService);
    auth.setCurrentUser(user);
    vi.spyOn(auth, 'restoreSession').mockReturnValue(of(user));
    const savedTheme = localStorage.getItem('campusflow-theme');
    const previousTheme = document.documentElement.dataset['theme'];
    onTestFinished(() => {
      if (savedTheme === null) localStorage.removeItem('campusflow-theme');
      else localStorage.setItem('campusflow-theme', savedTheme);
      if (previousTheme === undefined) delete document.documentElement.dataset['theme'];
      else document.documentElement.dataset['theme'] = previousTheme;
    });

    const harness = await RouterTestingHarness.create(path + '/profile');
    const portal = harness.routeNativeElement!;
    expect(portal.querySelector('main h1')?.textContent).toContain('My Profile');
    expect(portal.querySelector('main')?.textContent).toContain(user.username);
    expect(portal.querySelector('main a')?.getAttribute('href')).toBe(path + '/settings');
    expect(portal.querySelector('app-topbar a[href="' + path + '/profile"]')).toBeTruthy();
    await harness.navigateByUrl(path + '/settings');
    const settings = harness.routeNativeElement!;
    expect(settings.querySelector('main h1')?.textContent).toContain('Account Settings');
    settings.querySelector<HTMLInputElement>('input[type="radio"][value="dark"]')!.click();
    harness.detectChanges();
    expect(localStorage.getItem('campusflow-theme')).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(settings.querySelector('app-topbar [aria-label="Switch to light mode"]')).toBeTruthy();
    TestBed.inject(HttpTestingController).verify();
  });

  it.each([
    ['/admin', UserRole.SchoolAdmin, 'School Administrator Dashboard', 'Faculties'],
    ['/teacher', UserRole.Teacher, 'Teacher Dashboard', 'Assigned Courses'],
    ['/student', UserRole.Student, 'Student Dashboard', 'My Enrollments'],
  ])('renders the role dashboard at %s inside the portal layout', async (path, role, heading, module) => {
    const auth = TestBed.inject(AuthService);
    const username = 'account@school.com';
    const firstName = role === UserRole.Student ? null : 'Taylor';
    const lastName = role === UserRole.SchoolAdmin ? 'Morgan' : null;
    const user = { username, role, isAuthenticated: true, permission: null, firstName, lastName };
    auth.setCurrentUser(user);
    vi.spyOn(auth, 'restoreSession').mockReturnValue(of(user));

    const harness = await RouterTestingHarness.create(path);
    const portal = harness.routeNativeElement;

    const greeting = portal?.querySelector('main h1')?.textContent;
    const suffix = role === UserRole.SchoolAdmin ? ', Taylor Morgan' : role === UserRole.Teacher ? ', Taylor' : '';
    expect(greeting).toMatch(new RegExp('^Good (morning|afternoon|evening)' + suffix + '$'));
    expect(portal?.querySelector('main')?.textContent).toContain(heading);
    expect(portal?.querySelector('main')?.textContent).toContain(module);
    expect(portal?.querySelector('nav a[aria-current="page"]')?.getAttribute('href')).toBe(path);
  });

  it('redirects a teacher away from the faculty route without requesting faculties', async () => {
    const auth = TestBed.inject(AuthService);
    const user = {
      username: 'Taylor', role: UserRole.Teacher, isAuthenticated: true, permission: null, firstName: null, lastName: null,
    };
    vi.spyOn(auth, 'restoreSession').mockReturnValue(of(user));

    await RouterTestingHarness.create('/admin/faculties');

    expect(TestBed.inject(Router).url).toBe('/teacher');
    TestBed.inject(HttpTestingController).expectNone('/api/Faculties');
  });

  it('restores a saved theme and switches it from the topbar', async () => {
    const root = document.documentElement;
    localStorage.setItem('campusflow-theme', 'dark');
    onTestFinished(() => {
      localStorage.removeItem('campusflow-theme');
      delete root.dataset['theme'];
    });
    TestBed.createComponent(App);
    expect(root.dataset['theme']).toBe('dark');

    const auth = TestBed.inject(AuthService);
    vi.spyOn(auth, 'restoreSession').mockReturnValue(of({
      username: 'Taylor', role: UserRole.SchoolAdmin, isAuthenticated: true, permission: null, firstName: null, lastName: null,
    }));
    const harness = await RouterTestingHarness.create('/admin');
    const portal = harness.routeNativeElement!;
    const http = TestBed.inject(HttpTestingController);
    const year = new Date().getFullYear();
    http.expectOne('/api/AcademicSessions?page=1&pageSize=1&sortBy=startDate&sortDescending=true').flush({ page: 1, totalPages: 1, academicSessions: [
      { id: 1, name: 'Current session', startDate: `${year - 1}-01-01`, endDate: `${year + 1}-12-31` },
    ] });
    http.expectOne('/api/Students?pageSize=1').flush({ totalCount: 42 });
    http.expectOne('/api/Teachers?page=1&pageSize=100').flush({ page: 1, totalPages: 2, teachers: [{ isActive: false }] });
    http.expectOne('/api/Teachers?page=2&pageSize=100').flush({ page: 2, totalPages: 2, teachers: [{ isActive: true }] });
    http.expectOne('/api/Courses?pageSize=1').flush({ totalCount: 0 });
    http.expectOne('/api/Enrollments?pageSize=1').flush(null, { status: 503, statusText: 'Unavailable' });
    harness.detectChanges();
    const analytics = portal.querySelector('[aria-label="Dashboard analytics"]')!;
    expect(Array.from(analytics.querySelectorAll('dd'), value => value.textContent?.trim()))
      .toEqual(['42', '1', '0', 'Unavailable']);
    expect(portal.querySelector('main header')?.textContent).toContain('ADMIN PORTAL · Current session');
    http.verify();

    const lightToggle = portal.querySelector<HTMLButtonElement>('[aria-label="Switch to light mode"]')!;
    lightToggle.click();
    harness.detectChanges();

    expect(root.dataset['theme']).toBe('light');
    expect(localStorage.getItem('campusflow-theme')).toBe('light');
    expect(portal.querySelector('[aria-label="Switch to dark mode"]')).toBeTruthy();
    expect(portal.querySelector('main a[href="/admin/faculties/overview"]')?.textContent).toContain('Faculties');
    const account = portal.querySelector<HTMLDetailsElement>('app-topbar details')!;
    account.open = true;
    expect(account.querySelector('summary')).toBeTruthy();
    expect(account.textContent).toContain('My Profile');
    expect(account.textContent).toContain('Account Settings');
    expect(account.textContent).toContain('Logout');
    account.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(account.open).toBe(false);
  });

  it('requests sorted Faculty pages and exports using the selected server sort', async () => {
    vi.spyOn(TestBed.inject(AuthService), 'restoreSession').mockReturnValue(of({
      username: 'Taylor', role: UserRole.SchoolAdmin, isAuthenticated: true, permission: null, firstName: null, lastName: null,
    }));
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create('/admin/faculties');
    const page = harness.routeNativeElement!;
    http.expectOne('/api/AcademicSessions?page=1&pageSize=1&sortBy=startDate&sortDescending=true').flush({ page: 1, totalPages: 1, academicSessions: [] });
    const faculties = Array.from({ length: 12 }, (_, index) => ({
      id: index + 1, name: 'Faculty ' + (index + 1), code: 'FAC' + (index + 1),
    }));
    facultyRequest(http).flush(facultyPage(faculties.slice(0, 10), 1, 10, 12));
    await harness.fixture.whenStable();
    expect(page.querySelectorAll('tbody tr')).toHaveLength(10);
    expect(page.querySelector('tbody tr td:nth-child(3)')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Departments 1');
    expect(page.querySelector('tbody tr td:nth-child(4)')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Instructors 1');
    expect(page.querySelector('tbody tr td:nth-child(5)')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Students 10');
    expect(page.querySelector('th[aria-sort="ascending"]')?.textContent).toContain('Name');

    const nextPage = () => {
      page.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click();
      harness.detectChanges();
    };
    const sortBy = (label: string) => {
      const button = Array.from(page.querySelectorAll<HTMLButtonElement>('thead button'))
        .find(button => button.textContent?.trim() === label)!;
      button.click();
      harness.detectChanges();
    };
    nextPage();
    facultyRequest(http, 2).flush(facultyPage(faculties.slice(10), 2, 10, 12));
    harness.detectChanges();
    expect(page.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(page.querySelector('[aria-label="Faculty list pagination"]')?.textContent).toContain('Page 2 of 2');

    sortBy('Instructors');
    facultyRequest(http, 1, 10, 'teacherCount').flush(facultyPage(faculties.slice(0, 10), 1, 10, 12));
    harness.detectChanges();
    expect(page.querySelector('th[aria-sort="ascending"]')?.textContent).toContain('Instructors');
    sortBy('Instructors');
    facultyRequest(http, 1, 10, 'teacherCount', true).flush(facultyPage(faculties.slice(2).reverse(), 1, 10, 12));
    harness.detectChanges();
    expect(page.querySelector('th[aria-sort="descending"] .fa-sort-down')).toBeTruthy();
    expect(page.querySelector('tbody tr th')?.textContent?.trim()).toMatch(/Faculty 12$/);

    nextPage();
    facultyRequest(http, 2, 10, 'teacherCount', true).flush(facultyPage(faculties.slice(0, 2).reverse(), 2, 10, 12));
    harness.detectChanges();
    expect(page.querySelector<HTMLButtonElement>('[aria-label="Next page"]')?.disabled).toBe(true);

    const createUrl = vi.fn((_blob: Blob) => 'blob:faculty-export');
    const revokeUrl = vi.fn();
    const clickLink = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.stubGlobal('URL', class extends URL {
      static override createObjectURL = createUrl;
      static override revokeObjectURL = revokeUrl;
    });
    onTestFinished(() => {
      clickLink.mockRestore();
      vi.unstubAllGlobals();
    });
    const exportButton = Array.from(page.querySelectorAll('button'))
      .find(button => button.textContent?.trim() === 'Export CSV')!;
    exportButton.click();
    facultyRequest(http, 1, 100, 'teacherCount', true).flush(facultyPage([...faculties].reverse(), 1, 100));
    const [blob] = createUrl.mock.calls[0];
    const csv = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    expect(csv).toContain('"Faculty 1","FAC1","1","1","10"');
    expect(csv).toContain('"Faculty 12","FAC12","0","12","120"');
    expect(clickLink.mock.instances[0]).toHaveProperty('download', 'faculties.csv');
    await vi.waitFor(() => expect(revokeUrl).toHaveBeenCalledWith('blob:faculty-export'));

    const size = page.querySelector<HTMLSelectElement>('app-pagination select')!;
    size.value = '25';
    size.dispatchEvent(new Event('change'));
    facultyRequest(http, 1, 25, 'teacherCount', true).flush(facultyPage([...faculties].reverse(), 1, 25));
    harness.detectChanges();
    expect(page.querySelectorAll('tbody tr')).toHaveLength(12);
    expect(size.value).toBe('25');
    sortBy('Departments');
    facultyRequest(http, 1, 25, 'departmentCount').flush(facultyPage(faculties, 1, 25));
    harness.detectChanges();
    expect(page.querySelector('th[aria-sort="ascending"]')?.textContent).toContain('Departments');
    sortBy('Students');
    const studentsRequest = facultyRequest(http, 1, 25, 'studentCount');
    sortBy('Code');
    expect(studentsRequest.cancelled).toBe(true);
    facultyRequest(http, 1, 25, 'code').flush(facultyPage(faculties, 1, 25));
    harness.detectChanges();
    expect(page.querySelector('th[aria-sort="ascending"]')?.textContent).toContain('Code');
    const search = page.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value = 'fac12';
    search.form!.dispatchEvent(new Event('submit', { cancelable: true }));
    facultyRequest(http, 1, 100, 'code').flush(facultyPage(faculties, 1, 100));
    harness.detectChanges();
    expect(page.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(page.querySelector('tbody th a')?.textContent?.trim()).toBe('Faculty 12');
    http.verify();
  });

  it('shows Faculty overview totals and a non-clickable breadcrumb', async () => {
    vi.spyOn(TestBed.inject(AuthService), 'restoreSession').mockReturnValue(of({
      username: 'Taylor', role: UserRole.SchoolAdmin, isAuthenticated: true, permission: null,
      firstName: null, lastName: null,
    }));
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create('/admin/faculties/overview');
    http.expectOne('/api/AcademicSessions?page=1&pageSize=1&sortBy=startDate&sortDescending=true').flush({ academicSessions: [{ name: 'Latest session' }] });
    http.expectOne('/api/Faculties?page=1&pageSize=100').flush({
      ...facultyPage([{ id: 1, name: 'Science', code: 'SCI' }], 1, 100),
      totalPages: 2,
    });
    http.expectOne('/api/Faculties?page=2&pageSize=100').flush({
      ...facultyPage([{ id: 2, name: 'Arts', code: 'ART' }], 2, 100),
      totalPages: 2,
    });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    http.expectOne('/api/Faculties/overview').flush({
      scope: { facultyId: null, facultyName: null, faculties: [] },
      totals: { facultyCount: 2, departmentCount: 1, studentCount: 30, teacherCount: 3 },
      breakdown: [],
    });
    harness.detectChanges();
    expect(Array.from(page.querySelectorAll('app-stat-card dd'), value => value.textContent?.trim()))
      .toEqual(['2', '1', '30', '3']);
    expect(page.querySelectorAll('[aria-label="Current location"] a')).toHaveLength(0);
    expect(page.querySelector('main app-page-header')?.textContent).toContain('Latest session');
    expect(page.querySelector('[aria-label="Section views"] [aria-current="page"]')?.textContent?.trim()).toBe('Overview');
    http.verify();
  });

  it('opens Faculty details from the list and shows only its related departments', async () => {
    vi.spyOn(TestBed.inject(AuthService), 'restoreSession').mockReturnValue(of({
      username: 'Taylor', role: UserRole.SchoolAdmin, isAuthenticated: true, permission: null,
      firstName: null, lastName: null,
    }));
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create('/admin/faculties');
    const faculty = { id: 7, name: 'Science', code: 'SCI' };
    const departments = [
      { id: 1, name: 'Physics', code: 'PHY', programmeCount: 2, studentCount: 12, teacherCount: 3 },
    ];
    http.expectOne('/api/AcademicSessions?page=1&pageSize=1&sortBy=startDate&sortDescending=true').flush({ page: 1, totalPages: 1, academicSessions: [] });
    facultyRequest(http).flush(facultyPage([faculty]));
    harness.detectChanges();

    expect(harness.routeNativeElement?.querySelector('tbody th a')?.getAttribute('href')).toBe('/admin/faculties/7');
    harness.routeNativeElement?.querySelector<HTMLButtonElement>('[aria-label="View Science"]')?.click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/admin/faculties/7');
    http.expectOne('/api/Faculties/7').flush({
      ...faculty, departmentCount: 1, programmeCount: 2, studentCount: 12, teacherCount: 3, departments,
    });
    harness.detectChanges();

    const page = harness.routeNativeElement!;
    expect(page.querySelector('main h1')?.textContent?.trim()).toBe('Science');
    expect(page.querySelector('nav[aria-label="Portal navigation"] a[aria-current="page"]')?.getAttribute('href'))
      .toBe('/admin/faculties/overview');
    expect(Array.from(page.querySelectorAll('[aria-label="Faculty totals"] dd'), item => item.textContent?.trim()))
      .toEqual(['1', '2', '12', '3']);
    expect(page.querySelector('[aria-label="Current location"] a')?.getAttribute('href')).toBe('/admin/faculties');
    expect(page.querySelector('[aria-label="Current location"] [aria-current="page"]')?.textContent?.trim()).toBe('Faculty Details');
    expect(page.querySelector('tbody')?.textContent).toContain('Physics');
    expect(page.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(page.querySelector('app-metric-bars')?.textContent).toContain('Physics');
    expect(page.querySelectorAll('app-metric-bars')).toHaveLength(2);
    expect(page.querySelector('tbody a')?.getAttribute('href')).toBe('/admin/departments/1');
    expect(Array.from(page.querySelectorAll('main a'), link => link.getAttribute('href')))
      .toEqual(['/admin/departments/overview', '/admin/departments/overview', '/admin/departments/1', '/admin/departments']);

    await harness.navigateByUrl('/admin/faculties/8');
    http.expectOne('/api/Faculties/8').flush({
      id: 8, name: 'Arts', code: 'ART', departmentCount: 0, programmeCount: 0,
      studentCount: 0, teacherCount: 0, departments: [],
    });
    harness.detectChanges();
    expect(Array.from(harness.routeNativeElement!.querySelectorAll('[aria-label="Faculty totals"] dd'), item => item.textContent?.trim()))
      .toEqual(['0', '0', '0', '0']);
    expect(harness.routeNativeElement?.textContent).toContain('No departments are linked to this faculty.');

    await harness.navigateByUrl('/admin/faculties/9');
    http.expectOne('/api/Faculties/9').flush({ id: 9, name: 'Education', code: 'EDU' });
    harness.detectChanges();
    const limited = harness.routeNativeElement!;
    expect(limited.querySelector('main h1')?.textContent?.trim()).toBe('Education');
    expect(limited.querySelector('main app-page-header')?.textContent).toContain('EDU');
    expect(limited.querySelector('[aria-label="Faculty totals"], main app-data-table, main app-metric-bars')).toBeNull();
    await harness.navigateByUrl('/admin/departments/overview');
    const overview = harness.routeNativeElement!;
    http.expectOne('/api/Faculties?page=1&pageSize=100').flush({
      page: 1, totalPages: 1, faculties: [{ id: 7, name: 'Science', code: 'SCI' }],
    });
    http.expectOne('/api/Departments/overview').flush({
      scope: { facultyId: null, facultyName: null, faculties: [] },
      totals: { departmentCount: 1, programmeCount: 1, studentCount: 0, teacherCount: 2 },
      breakdown: [{ id: 1, name: 'Physics', facultyId: 7, facultyName: 'Science', studentCount: 0, teacherCount: 2 }],
    });
    harness.detectChanges();
    expect(overview.querySelectorAll('app-stat-card')).toHaveLength(4);
    expect(overview.textContent).toContain('Coming Soon');
    expect(overview.querySelector('main select')).toBeNull();
    expect(overview.textContent).not.toContain('View departments');
    http.verify();
  });

  it('shows scoped course analytics and carries the scope to the directory', async () => {
    vi.spyOn(TestBed.inject(AuthService), 'restoreSession').mockReturnValue(of({
      username: 'Taylor', role: UserRole.SchoolAdmin, isAuthenticated: true, permission: null,
      firstName: null, lastName: null,
    }));
    const harness = await RouterTestingHarness.create('/admin/courses/overview?facultyId=1');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(req => req.url === '/api/AcademicSessions').flush({ academicSessions: [] });
    http.expectOne(req => req.url === '/api/Departments').flush({
      page: 1, totalPages: 1,
      departments: [{ id: 7, name: 'Computing', facultyId: 1, facultyName: 'Science' }],
    });
    http.expectOne(req => req.url === '/api/Semesters').flush({
      page: 1, totalPages: 1,
      semesters: [{ id: 6, name: 'Second semester', academicSessionName: '2024/2025',
        startDate: '2025-04-01', endDate: '2025-08-01' }],
    });
    const preview = http.expectOne(req => req.url === '/api/Courses' && req.params.get('facultyId') === '1' &&
      req.params.get('pageSize') === '5');
    preview.flush({ courses: [{ id: 5, code: 'CS101', name: 'Algorithms', departmentName: 'Computing', creditUnits: 3 }] });
    const summary = {
      totals: { courseCount: 10, departmentCount: 2, totalCreditUnits: 30, offeredCourseCount: null },
      byDepartment: [{ departmentId: 7, departmentName: 'Computing', courseCount: 9 }],
      byCreditUnits: [{ creditUnits: 3, courseCount: 10 }],
    };
    await harness.fixture.whenStable();
    http.expectOne(req => req.url === '/api/Courses/overview' && req.params.get('facultyId') === '1' &&
      !req.params.has('semesterId')).flush(summary);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('a[href="/admin/courses?facultyId=1"]')).not.toBeNull();
    expect(root.querySelector('a[href="/admin/courses/5"]')?.textContent).toContain('CS101');
    expect(root.querySelector('[aria-label="Credit unit distribution"]')?.textContent).toContain('3 credit units');
    expect(root.textContent).toContain('Select a semester to see this count.');
    const semester = root.querySelectorAll<HTMLSelectElement>('main select')[2];
    semester.value = '6';
    semester.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
    http.expectOne(req => req.url === '/api/Courses/overview' && req.params.get('semesterId') === '6' &&
      req.params.get('facultyId') === '1').flush({ ...summary, totals: { ...summary.totals, offeredCourseCount: 4 } });
    harness.detectChanges();
    const offered = Array.from(root.querySelectorAll('app-stat-card')).find(card => card.textContent?.includes('Offered this semester'));
    expect(offered?.textContent).toContain('2024/2025');
    expect(offered?.querySelector('dd')?.textContent).toContain('4');
    http.verify();
  });

  it('opens the Courses directory with a department filter and creates a course', async () => {
    shimNativeDialog();
    vi.spyOn(TestBed.inject(AuthService), 'restoreSession').mockReturnValue(of({
      username: 'Taylor', role: UserRole.SchoolAdmin, isAuthenticated: true, permission: null,
      firstName: null, lastName: null,
    }));
    const harness = await RouterTestingHarness.create('/admin/courses?departmentId=7');
    const http = TestBed.inject(HttpTestingController);
    const root = harness.routeNativeElement!;
    http.expectOne(req => req.url === '/api/AcademicSessions').flush({ academicSessions: [] });
    http.expectOne(req => req.url === '/api/Departments').flush({
      page: 1, totalPages: 1,
      departments: [{ id: 7, name: 'Computing', facultyId: 1, facultyName: 'Science' }],
    });
    const course = { id: 5, code: 'CS101', name: 'Algorithms', departmentId: 7, departmentName: 'Computing', creditUnits: 1 };
    const directory = () => http.expectOne(req =>
      req.method === 'GET' && req.url === '/api/Courses' && req.params.get('departmentId') === '7',
    );
    directory().flush({ courses: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0 });
    harness.detectChanges();
    Array.from(root.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Add course')!.click();
    harness.detectChanges();
    for (const [id, value] of [['course-code', course.code], ['course-name', course.name]]) {
      const input = root.querySelector<HTMLInputElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    root.querySelector('form#course-editor')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const create = http.expectOne({ method: 'POST', url: '/api/Courses' });
    expect(create.request.body).toEqual({ code: 'CS101', name: 'Algorithms', departmentId: 7, creditUnits: 1 });
    create.flush(course, { status: 201, statusText: 'Created' });
    await harness.fixture.whenStable();
    directory().flush({ courses: [course], page: 1, pageSize: 10, totalCount: 1, totalPages: 1 });
    harness.detectChanges();
    expect(root.querySelector('tbody a[href="/admin/courses/5"]')?.textContent).toContain('Algorithms');
    http.verify();
  });

  it('filters the Course catalogue by multiple departments and opens Programme context', async () => {
    vi.spyOn(TestBed.inject(AuthService), 'restoreSession').mockReturnValue(of({
      username: 'Taylor', role: UserRole.SchoolAdmin, isAuthenticated: true, permission: null,
      firstName: null, lastName: null,
    }));
    const harness = await RouterTestingHarness.create('/admin/courses?departmentId=7&departmentId=8');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(req => req.url === '/api/AcademicSessions').flush({ academicSessions: [] });
    http.expectOne(req => req.url === '/api/Departments').flush({
      page: 1, totalPages: 1, departments: [
        { id: 7, name: 'Computing', facultyId: 1, facultyName: 'Science' },
        { id: 8, name: 'Mathematics', facultyId: 1, facultyName: 'Science' },
      ],
    });
    const algorithms = { id: 5, code: 'CS101', name: 'Algorithms', departmentId: 7, creditUnits: 3 };
    http.expectOne(req => req.url === '/api/Courses' && req.params.get('pageSize') === '100' &&
      !req.params.has('departmentId')).flush({
      page: 1, totalPages: 1,
      courses: [algorithms, { ...algorithms, id: 6, departmentId: 8, name: 'Algebra' },
        { ...algorithms, id: 9, departmentId: 9, name: 'Physics' }],
    });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    expect(page.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(page.querySelector('tbody')?.textContent).not.toContain('Physics');
    page.querySelectorAll<HTMLInputElement>('input[name="course-directory-mode"]')[1].click();
    await harness.fixture.whenStable();
    http.expectOne(req => req.url === '/api/Programmes' && req.params.get('pageSize') === '10').flush({
      page: 1, pageSize: 10, totalCount: 1, totalPages: 1, programmes: [
        { id: 21, name: 'Computing', degreeType: 'B.Sc.', departmentId: 7, departmentName: 'Computing' },
      ],
    });
    harness.detectChanges();
    const programmeSearch = page.querySelector<HTMLInputElement>('#course-programme-picker input')!;
    programmeSearch.value = 'CMP';
    programmeSearch.dispatchEvent(new Event('input'));
    const matches = await vi.waitFor(() => http.expectOne(req => req.url === '/api/Programmes' &&
      req.params.get('pageSize') === '10' && req.params.get('searchTerm') === 'CMP'));
    matches.flush({ page: 1, pageSize: 10, totalCount: 1, totalPages: 1, programmes: [
      { id: 21, name: 'Computing', code: 'CMP', degreeType: 'B.Sc.', departmentId: 7, departmentName: 'Computing' },
    ] });
    harness.detectChanges();
    page.querySelector<HTMLButtonElement>('#course-programme-picker li button')!.click();
    await harness.fixture.whenStable();
    const slot = { level: 100, studyYear: null, semesterPosition: 1 };
    http.expectOne('/api/Programmes/21/curriculum').flush({
      isConfigured: true, validSlots: [slot, { ...slot, semesterPosition: 2 }],
      courses: [{ ...algorithms, ...slot, assignmentId: 10, courseId: 5, classification: 'Elective' }],
    });
    harness.detectChanges();
    expect(page.querySelector('tbody a[href="/admin/courses/5"]')?.textContent).toContain('CS101');
    const courseSearch = page.querySelector<HTMLInputElement>('input[aria-label="Search courses in this curriculum slot by name or code"]')!;
    courseSearch.value = 'physics';
    courseSearch.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(page.textContent).toContain('No courses match your search in this slot.');
    courseSearch.value = '';
    courseSearch.dispatchEvent(new Event('input'));
    const slotSelect = page.querySelector<HTMLSelectElement>('app-course-programme-context select')!;
    slotSelect.value = '1';
    slotSelect.dispatchEvent(new Event('change'));
    harness.detectChanges();
    expect(page.textContent).toContain('No courses assigned to this slot.');
  });

  it('renders the Department directory and submits sorting, paging, and search', async () => {
    vi.spyOn(TestBed.inject(AuthService), 'restoreSession').mockReturnValue(of({
      username: 'Taylor', role: UserRole.SchoolAdmin, isAuthenticated: true, permission: null,
      firstName: null, lastName: null,
    }));
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create('/admin/departments?facultyId=7');
    http.expectOne(request => request.url === '/api/AcademicSessions').flush({ academicSessions: [] });
    http.expectOne(request => request.url === '/api/Faculties').flush({
      page: 1, totalPages: 1, faculties: [{ id: 7, name: 'Science', code: 'SCI' }],
    });
    const expectPage = (page: number, size: number, sortBy: string, facultyId: string | null = '7') => http.expectOne(request =>
      request.url === '/api/Departments' && request.params.get('page') === String(page) &&
      request.params.get('pageSize') === String(size) && request.params.get('sortBy') === sortBy &&
      request.params.get('sortDescending') === 'false' && request.params.get('facultyId') === facultyId,
    );
    const physics = { id: 4, name: 'Physics', code: 'PHY', facultyId: 7, facultyName: 'Science' };
    expectPage(1, 10, 'name').flush({ page: 1, pageSize: 10, totalCount: 11, totalPages: 2, departments: [physics] });
    await harness.fixture.whenStable();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('tbody a')?.getAttribute('href')).toBe('/admin/departments/4');
    expect(page.querySelector('nav[aria-label="Portal navigation"] a[aria-current="page"]')?.getAttribute('href'))
      .toBe('/admin/departments/overview');
    page.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click();
    await harness.fixture.whenStable();
    expectPage(2, 10, 'name').flush({ page: 2, pageSize: 10, totalCount: 11, totalPages: 2, departments: [physics] });
    await harness.fixture.whenStable();
    const facultySort = Array.from(page.querySelectorAll<HTMLButtonElement>('thead button'))
      .find(button => button.textContent?.trim() === 'Faculty')!;
    facultySort.click();
    await harness.fixture.whenStable();
    expectPage(1, 10, 'facultyName').flush({ page: 1, pageSize: 10, totalCount: 1, totalPages: 1, departments: [physics] });
    await harness.fixture.whenStable();
    const search = page.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value = 'ZZZ';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    const searchRequest = await vi.waitFor(() => expectPage(1, 100, 'facultyName'));
    searchRequest.flush({ page: 1, pageSize: 100, totalCount: 1, totalPages: 1, departments: [physics] });
    await harness.fixture.whenStable();
    expect(page.textContent).toContain('No matching departments.');
    page.querySelector<HTMLButtonElement>('[aria-label="Remove Science"]')!.click();
    await harness.fixture.whenStable();
    expectPage(1, 100, 'facultyName', null).flush({ page: 1, totalPages: 1, departments: [physics] });
    await harness.fixture.whenStable();
    expect(page.querySelector('[aria-label="Selected faculties"]')).toBeNull();
    http.verify();
  });

  it('emits confirmation and permits Escape only while idle', () => {
    shimNativeDialog();
    const fixture = TestBed.createComponent(ConfirmDialog);
    fixture.componentRef.setInput('heading', 'Confirm change');
    fixture.componentRef.setInput('message', 'Apply the selected changes?');
    fixture.componentRef.setInput('destructive', true);
    const confirmed = vi.fn();
    const cancelled = vi.fn();
    fixture.componentInstance.confirmed.subscribe(confirmed);
    fixture.componentInstance.cancelled.subscribe(cancelled);
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.open).toBe(true);

    const action = dialog.querySelector<HTMLButtonElement>('.ui-button-danger')!;
    action.click();
    expect(confirmed).toHaveBeenCalledOnce();
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    expect(action.disabled).toBe(true);
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(cancelled).not.toHaveBeenCalled();

    fixture.componentRef.setInput('busy', false);
    fixture.detectChanges();
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(cancelled).toHaveBeenCalledOnce();
    fixture.destroy();
  });

  it('lists, creates, edits, and deletes faculties through the admin route', async () => {
    shimNativeDialog();
    const auth = TestBed.inject(AuthService);
    const user = {
      username: 'Taylor', role: UserRole.SchoolAdmin, isAuthenticated: true, permission: null, firstName: null, lastName: null,
    };
    vi.spyOn(auth, 'restoreSession').mockReturnValue(of(user));
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create('/admin/faculties');
    http.expectOne('/api/AcademicSessions?page=1&pageSize=1&sortBy=startDate&sortDescending=true').flush({ page: 1, totalPages: 1, academicSessions: [] });
    const page = harness.routeNativeElement!;
    const api = '/api/Faculties';
    const click = (label: string) => {
      const button = Array.from(page.querySelectorAll<HTMLButtonElement>('main button'))
        .find((candidate) => candidate.textContent?.trim() === label);
      expect(button).toBeDefined();
      button!.click();
      harness.detectChanges();
    };
    const fill = (id: string, value: string) => {
      const input = page.querySelector<HTMLInputElement>(id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };

    expect(page.querySelector('nav[aria-label="Portal navigation"] a[aria-current="page"]')?.getAttribute('href'))
      .toBe('/admin/faculties/overview');
    const location = page.querySelector('[aria-label="Current location"]');
    expect(location?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Administrative Portal / Faculties');
    expect(page.querySelector('main app-page-header')?.textContent).toContain('ADMIN PORTAL');
    expect(portalNavigation.admin.map(group => group.title)).toEqual([
      'Overview', 'Academics', 'People', 'Operations', 'Accounts',
    ]);
    expect(Array.from(page.querySelectorAll('nav[aria-label="Portal navigation"] a')).map(link => link.getAttribute('href')))
      .toEqual(['/admin', '/admin/faculties/overview', '/admin/departments/overview', '/admin/programmes/overview', '/admin/courses/overview', '/admin/academic-sessions', '/admin/semesters', '/admin/course-offerings', '/admin/students/overview', '/admin/teachers/overview', '/admin/teacher-invitations', '/admin/enrollments/overview', '/admin/class-sessions', '/admin/attendance', '/admin/profile', '/admin/settings',
        '/admin', '/admin/faculties/overview', '/admin/departments/overview', '/admin/programmes/overview', '/admin/courses/overview', '/admin/academic-sessions', '/admin/semesters', '/admin/course-offerings', '/admin/students/overview', '/admin/teachers/overview', '/admin/teacher-invitations', '/admin/enrollments/overview', '/admin/class-sessions', '/admin/attendance', '/admin/profile', '/admin/settings']);
    expect(page.textContent).toContain('Loading faculties');
    facultyRequest(http).flush(null, { status: 500, statusText: 'Error' });
    harness.detectChanges();
    expect(page.textContent).toContain('Could not load faculties.');
    click('Retry');
    facultyRequest(http).flush([{ id: 7, name: 'Science', code: 'SCI' }]);
    harness.detectChanges();
    expect(page.textContent).toContain('The Faculty API returned an unexpected response.');
    expect(page.textContent).not.toContain('No faculties yet.');
    click('Retry');
    facultyRequest(http).flush(facultyPage([], 2));
    harness.detectChanges();
    expect(page.textContent).toContain('The Faculty API returned an unexpected response.');
    expect(page.textContent).not.toContain('Loading faculties');
    click('Retry');
    facultyRequest(http).flush(facultyPage([]));
    harness.detectChanges();
    expect(page.textContent).toContain('No faculties yet.');

    click('Add faculty');
    const drawer = page.querySelector<HTMLDialogElement>('dialog')!;
    expect(drawer.open).toBe(true);
    drawer.dispatchEvent(new Event('cancel', { cancelable: true }));
    harness.detectChanges();
    expect(page.querySelector('dialog')).toBeNull();
    click('Add faculty');
    fill('#faculty-name', '   ');
    fill('#faculty-code', 'SCI');
    click('Save faculty');
    http.expectNone(api);
    expect(page.textContent).toContain('Enter a name');
    fill('#faculty-name', ' Science ');
    click('Save faculty');
    const create = http.expectOne({ url: api, method: 'POST' });
    const savingDrawer = page.querySelector<HTMLDialogElement>('dialog')!;
    savingDrawer.dispatchEvent(new Event('cancel', { cancelable: true }));
    harness.detectChanges();
    expect(savingDrawer.open).toBe(true);
    expect(create.request.body).toEqual({ name: 'Science', code: 'SCI' });
    const faculty = { id: 7, name: 'Science', code: 'SCI' };
    create.flush(faculty, { status: 201, statusText: 'Created' });
    facultyRequest(http).flush(facultyPage([faculty]));
    harness.detectChanges();

    click('Edit');
    expect(page.querySelector<HTMLInputElement>('#faculty-name')?.value).toBe('Science');
    fill('#faculty-name', 'Natural Sciences');
    click('Save faculty');
    const update = http.expectOne({ url: `${api}/7`, method: 'PUT' });
    expect(update.request.body).toEqual({ name: 'Natural Sciences', code: 'SCI' });
    update.flush(null, { status: 409, statusText: 'Conflict' });
    harness.detectChanges();
    expect(page.textContent).toContain('A faculty with this code already exists.');
    expect(page.querySelector<HTMLInputElement>('#faculty-name')?.value).toBe('Natural Sciences');

    fill('#faculty-code', 'NSCI');
    click('Save faculty');
    const updated = { id: 7, name: 'Natural Sciences', code: 'NSCI' };
    http.expectOne({ url: `${api}/7`, method: 'PUT' }).flush(updated);
    facultyRequest(http).flush(facultyPage([updated]));
    harness.detectChanges();
    expect(page.textContent).toContain('Faculty updated.');
    expect(page.querySelector('tbody')?.textContent).toContain('NSCI');
    const openDelete = () => {
      const button = page.querySelector<HTMLButtonElement>('[aria-label="Delete Natural Sciences"]')!;
      expect(button.textContent?.trim()).toBe('');
      expect(button.querySelector('.fa-trash')).toBeTruthy();
      expect(button.classList.contains('text-danger-foreground')).toBe(true);
      expect(button.classList.contains('opacity-80')).toBe(true);
      button.click();
      harness.detectChanges();
    };
    openDelete();
    const confirmation = page.querySelector('dialog');
    expect(confirmation?.textContent).toContain('Delete Natural Sciences?');
    click('Delete faculty');
    const detail = 'Natural Sciences cannot be deleted because it has assigned departments.';
    http.expectOne({ url: `${api}/7`, method: 'DELETE' }).flush({ title: 'Faculty Has Departments', detail }, {
      status: 409, statusText: 'Conflict',
    });
    harness.detectChanges();
    const notification = page.querySelector('dialog');
    expect(notification).toBe(confirmation);
    expect(notification?.textContent).toContain(detail);
    expect(Array.from(notification?.querySelectorAll('button') ?? [], button => button.textContent?.trim())).toEqual(['Close']);
    click('Close');
    expect(page.querySelector('dialog')).toBeNull();
    openDelete();
    click('Delete faculty');
    http.expectOne({ url: `${api}/7`, method: 'DELETE' }).flush(null, {
      status: 204, statusText: 'No Content',
    });
    facultyRequest(http).flush(facultyPage([]));
    harness.detectChanges();
    expect(page.querySelector('dialog')).toBeNull();
    expect(page.textContent).toContain('Faculty deleted.');
    http.verify();
  });
});
