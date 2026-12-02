import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { UserRole } from '../../../core/auth/user-role';
import { AuthInterceptor } from '../../../core/interceptors/auth.interceptor';
import { AcademicSessionService } from '../academic-sessions/services/academic-session.service';
import { DepartmentDetails } from './pages/department-details/department-details';
import { DepartmentList } from './pages/department-list/department-list';

const department = { id: 7, name: 'Computing', code: 'CS', facultyId: 1, facultyName: 'Science' };
const counts = { programmeCount: 1, courseCount: 2, studentCount: 0, teacherCount: 0 };

describe('Department API views', () => {
  let queryParams: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  const setRole = (role: UserRole) => TestBed.inject(AuthService).setCurrentUser({
    username: 'user', role, isAuthenticated: true, permission: null, firstName: null, lastName: null,
  });

  beforeEach(() => {
    queryParams = new BehaviorSubject(convertToParamMap({}));
    sessionStorage.setItem('schoolms_access_token', 'fixture-token');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptorsFromDi()),
        { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
        provideHttpClientTesting(),
        { provide: AcademicSessionService, useValue: { latest: () => of(null) } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 7 })), queryParamMap: queryParams } },
      ],
    });
  });

  afterEach(() => {
    sessionStorage.removeItem('schoolms_access_token');
    TestBed.inject(HttpTestingController).verify();
  });

  it('uses server pagination, resets on faculty changes, and toggles instructor sorting', () => {
    setRole(UserRole.SchoolAdmin);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockImplementation(async (_commands, extras) => {
      queryParams.next(convertToParamMap(extras?.queryParams ?? {}));
      return true;
    });
    const fixture = TestBed.createComponent(DepartmentList);
    const http = TestBed.inject(HttpTestingController);
    const root: HTMLElement = fixture.nativeElement;
    const render = () => { fixture.detectChanges(); TestBed.tick(); };
    const page = (expectedPage: number, faculty: string | null, sort = 'name', descending = false) => {
      const request = http.expectOne(req => req.url === '/api/Departments');
      expect(request.request.headers.get('Authorization')).toBe('Bearer fixture-token');
      expect(request.request.params.get('page')).toBe(String(expectedPage));
      expect(request.request.params.get('pageSize')).toBe('10');
      expect(request.request.params.get('facultyId')).toBe(faculty);
      expect(request.request.params.get('sortBy')).toBe(sort);
      expect(request.request.params.get('sortDescending')).toBe(String(descending));
      request.flush({ departments: [{ ...department, ...counts }], page: expectedPage, pageSize: 10, totalCount: 20, totalPages: 2 });
      render();
    };
    render();
    http.expectOne(req => req.url === '/api/Faculties').flush({
      page: 1, totalPages: 1, faculties: [{ id: 1, name: 'Science' }, { id: 2, name: 'Arts' }],
    });
    page(1, null);
    const headers = Array.from(root.querySelectorAll('thead th')).map(th => th.textContent?.trim());
    const courseColumn = headers.indexOf('Courses');
    expect(courseColumn).toBeGreaterThan(-1);
    expect(headers).not.toContain('ID');
    expect(headers).not.toContain('Faculty ID');
    expect(root.querySelector('tbody tr')?.children[courseColumn].textContent).toContain('2');
    expect(root.querySelector('button.ui-button-secondary')?.textContent).toContain('Export CSV');

    root.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click();
    render();
    page(2, null);

    const options = root.querySelectorAll<HTMLInputElement>('app-checkbox-multi-select input[type="checkbox"]');
    const toggle = (option: HTMLInputElement, checked: boolean) => {
      option.checked = checked;
      option.dispatchEvent(new Event('change'));
    };
    toggle(options[0], true);
    render();
    page(1, '1');

    const sort = () => Array.from(root.querySelectorAll('th button'))
      .find(button => button.textContent?.trim() === 'Instructors') as HTMLButtonElement;
    sort().click();
    render();
    page(1, '1', 'teacherCount');
    sort().click();
    render();
    page(1, '1', 'teacherCount', true);

    toggle(options[0], false);
    render();
    page(1, null, 'teacherCount', true);

    const courseSort = Array.from(root.querySelectorAll('th button'))
      .find(button => button.textContent?.trim() === 'Courses') as HTMLButtonElement;
    courseSort.click();
    render();
    page(1, null, 'courseCount');
    courseSort.click();
    render();
    page(1, null, 'courseCount', true);

    toggle(options[0], true);
    render();
    page(1, '1', 'courseCount', true);
    toggle(options[1], true);
    render();
    const multi = http.expectOne(req => req.url === '/api/Departments');
    expect(multi.request.params.get('pageSize')).toBe('100');
    expect(multi.request.params.get('sortBy')).toBe('courseCount');
    multi.flush({ page: 1, totalPages: 1, departments: [
      department, { ...department, id: 8, facultyId: 2, name: 'History' },
      { ...department, id: 9, facultyId: 3, name: 'Economics' },
    ] });
    render();
    expect(root.textContent).toContain('History');
    expect(root.textContent).not.toContain('Economics');
    expect(root.querySelector('button[aria-label="Edit"]')).not.toBeNull();
    expect(root.querySelector('button[aria-label="Delete"]')).not.toBeNull();

  });

  it('hides count sorts and columns for the basic directory fixture', () => {
    setRole(UserRole.Teacher);
    const fixture = TestBed.createComponent(DepartmentList);
    fixture.detectChanges();
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(req => req.url === '/api/Faculties').flush({ page: 1, totalPages: 0, faculties: [] });
    http.expectOne(req => req.url === '/api/Departments').flush({
      departments: [department], page: 1, pageSize: 10, totalCount: 1, totalPages: 1,
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Computing');
    expect(fixture.nativeElement.textContent).not.toContain('Instructors');
    expect(fixture.nativeElement.textContent).not.toContain('Students');
  });

  it.each([
    { role: UserRole.SchoolAdmin, payload: { ...department, ...counts, programmes: [
      { id: 11, name: 'Computer Science', code: 'BSC-CS', studyType: 'Undergraduate', degreeType: 'B.Sc.', durationInYears: 4, requiredCreditUnits: 120, studentCount: 0 },
    ] }, expected: 'Computer Science' },
    { role: UserRole.SchoolAdmin, payload: { ...department, programmeCount: 0, studentCount: 0, teacherCount: 0, programmes: [] }, expected: 'No programmes yet.' },
    { role: UserRole.Teacher, payload: department, expected: null },
  ])('renders the details payload for $role', ({ role, payload, expected }) => {
    setRole(role);
    const fixture = TestBed.createComponent(DepartmentDetails);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne({ url: '/api/Departments/7', method: 'GET' }).flush(payload);
    fixture.detectChanges();
    TestBed.tick();
    if (role === UserRole.SchoolAdmin) {
      http.expectOne(req => req.url === '/api/Courses' && req.params.get('departmentId') === '7').flush({
        page: 1, totalPages: 1, courses: [
          { id: 1, name: 'Algorithms', code: 'ALG', creditUnits: 3, departmentId: 7 },
        ],
      });
      fixture.detectChanges();
    }
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('h1')?.textContent).toContain('Computing');
    expect(root.textContent).toContain('Science');
    expect(root.textContent).toContain('CS');
    if (expected === null) {
      expect(root.querySelector('app-stat-card, app-data-table, app-metric-bars')).toBeNull();
    } else {
      expect(root.textContent).toContain(expected);
      root.querySelector<HTMLButtonElement>('[aria-controls="department-course-catalogue"]')!.click();
      fixture.detectChanges();
      const catalogue = root.querySelector('#department-course-catalogue');
      expect(catalogue?.textContent).not.toContain('Algorithms');
      if ('programmes' in payload && payload.programmes.length) {
        const panel = catalogue!.querySelector('details')!;
        expect(panel.querySelector('summary')?.textContent).toContain('B.Sc. Computer Science');
        http.expectNone('/api/Programmes/11/curriculum');
        panel.open = true;
        panel.dispatchEvent(new Event('toggle'));
        fixture.detectChanges();
        TestBed.tick();
        const slot = { level: 100, studyYear: null, semesterPosition: 1 };
        http.expectOne('/api/Programmes/11/curriculum').flush({
          isConfigured: true, validSlots: [slot, { ...slot, semesterPosition: 2 }],
          courses: [{ ...slot, assignmentId: 1, courseId: 1, code: 'ALG', name: 'Algorithms',
            creditUnits: 3, classification: 'Compulsory' }],
        });
        fixture.detectChanges();
        expect(catalogue?.querySelector('a[href="/admin/courses/1"]')?.textContent).toContain('ALG');
        expect(catalogue?.textContent).toContain('No courses assigned to this slot.');
      } else {
        expect(catalogue?.textContent).toContain('No programmes available');
      }
      expect(Array.from(root.querySelectorAll('app-stat-card dd'), card => card.textContent?.trim())).toContain('0');
      if ('programmes' in payload && payload.programmes.length) {
        expect(root.querySelector('app-metric-bars')?.textContent).toContain(expected);
        expect(root.querySelector('a[aria-label="View curriculum for B.Sc. Computer Science"]')?.getAttribute('href'))
          .toBe('/admin/programmes/11?view=curriculum');
      }
      expect(root.textContent).toContain('Related information');
    }
  });
});
