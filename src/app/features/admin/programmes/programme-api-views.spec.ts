import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { onTestFinished, vi } from 'vitest';

import { AuthService } from '../../../core/auth/auth.service';
import { AuthInterceptor } from '../../../core/interceptors/auth.interceptor';
import { AcademicSessionService } from '../academic-sessions/services/academic-session.service';
import { StudentDetails } from '../students/pages/student-details/student-details';
import { CourseDetails } from '../courses/pages/course-details/course-details';
import { CurriculumResponse } from './models/curriculum.model';
import { ProgrammeDetails } from './pages/programme-details/programme-details';
import { ProgrammeList } from './pages/programme-list/programme-list';
import { ProgrammeOverview } from './pages/programme-overview/programme-overview';

const programme = {
  id: 21, name: 'Computing', code: 'BSC-CS', departmentId: 7, departmentName: 'Science',
  studyType: 'Undergraduate', degreeType: 'B.Sc.', durationInYears: 4,
  requiredCreditUnits: 120, studentCount: 0,
};

const emptyPlan: CurriculumResponse = {
  isConfigured: false, validSlots: [], availableLevels: [], availableStudyYears: [],
  availableSemesterPositions: [], courses: [], totals: { courseCount: 0, creditUnits: 0 },
};

const firstSlot = { level: 100, studyYear: null, semesterPosition: 1 };
const secondSlot = { ...firstSlot, semesterPosition: 2 };
const assignment = {
  ...secondSlot, assignmentId: 19, courseId: 5, code: 'CSC101', name: 'Algorithms',
  creditUnits: 3, classification: 'Compulsory',
};

describe('Programme read views', () => {
  beforeEach(() => {
    sessionStorage.setItem('schoolms_access_token', 'fixture-token');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'admin/programmes', component: ProgrammeList },
          { path: 'admin/programmes/overview', component: ProgrammeOverview },
          { path: 'admin/programmes/:id', component: ProgrammeDetails },
          { path: 'admin/courses/:id', component: CourseDetails },
          { path: 'admin/students/:id', component: StudentDetails },
        ]),
        provideHttpClient(withInterceptorsFromDi()),
        { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
        provideHttpClientTesting(),
        { provide: AcademicSessionService, useValue: { latest: () => of(null) } },
      ],
    });
  });

  it('uses overview totals and requests the selected department scope', async () => {
    const harness = await RouterTestingHarness.create('/admin/programmes/overview');
    const http = TestBed.inject(HttpTestingController);
    const root = harness.routeNativeElement!;
    const flushOverview = (url: string, departmentIds: number[]) => {
      http.expectOne(url).flush({
        scope: { departmentIds }, totals: { programmeCount: 1, departmentCount: 1, studentCount: 0 },
        breakdown: [{ id: programme.id, name: programme.name, studentCount: 0 }], degreeTypeBreakdown: [{ degreeType: 'B.Sc.', programmeCount: 1 },
          { degreeType: 'M.Sc.', programmeCount: departmentIds.length ? 0 : 2 }],
      });
      TestBed.tick();
      const lookup = http.expectOne(req => req.url === '/api/Programmes');
      expect(lookup.request.params.getAll('departmentIds'))
        .toEqual(departmentIds.length > 1 ? departmentIds.map(String) : null);
      lookup.flush({ programmes: [programme], page: 1, totalPages: 1 });
      TestBed.tick();
    };
    http.expectOne(req => req.url === '/api/Departments').flush({
      departments: [{ id: 7, name: 'Science' }, { id: 8, name: 'Arts' }], page: 1, totalPages: 1,
    });
    flushOverview('/api/Programmes/overview', []);
    expect(root.querySelector('a[href="/admin/programmes"]')?.textContent).toContain('All programmes');
    expect(root.querySelector('app-metric-bars')?.textContent).toContain('B.Sc. Computing');
    expect(Array.from(root.querySelectorAll('app-stat-card dd'), cell => cell.textContent?.trim())).toEqual(['1', '1', '0']);
    const degreeCard = () => root.querySelector('[aria-label="Programmes by degree type"]');
    expect(Array.from(degreeCard()!.querySelectorAll('dd'), count => count.textContent?.trim())).toEqual(['1', '2']);
    const checkboxes = root.querySelectorAll<HTMLInputElement>('app-checkbox-multi-select input[type="checkbox"]');
    checkboxes[0].click();
    TestBed.tick();
    const stale = http.expectOne('/api/Programmes/overview?departmentId=7');
    checkboxes[1].click();
    TestBed.tick();
    expect(stale.cancelled).toBe(true);
    flushOverview('/api/Programmes/overview?departmentIds=7&departmentIds=8', [7, 8]);
    expect(root.querySelector('[aria-label="Selected departments"]')?.textContent).toContain('Clear all');
    expect(Array.from(degreeCard()!.querySelectorAll('dd'), count => count.textContent?.trim())).toEqual(['1', '0']);
  });

  afterEach(() => {
    sessionStorage.removeItem('schoolms_access_token');
    TestBed.inject(HttpTestingController).verify();
  });

  it('uses a deep-linked department, resets the page on selection, and sorts students both ways', async () => {
    const harness = await RouterTestingHarness.create('/admin/programmes?departmentId=7');
    const root = harness.routeNativeElement!;
    const http = TestBed.inject(HttpTestingController);
    const render = () => { harness.detectChanges(); TestBed.tick(); };
    const page = (expectedPage: number, departmentId: string | null, sort = 'name', descending = false) => {
      const request = http.expectOne(req => req.url === '/api/Programmes' && req.method === 'GET');
      expect(request.request.headers.get('Authorization')).toBe('Bearer fixture-token');
      expect(request.request.params.get('departmentId')).toBe(departmentId);
      expect(request.request.params.get('page')).toBe(String(expectedPage));
      expect(request.request.params.get('pageSize')).toBe('10');
      expect(request.request.params.get('sortBy')).toBe(sort);
      expect(request.request.params.get('sortDescending')).toBe(String(descending));
      request.flush({ programmes: [programme], page: expectedPage, pageSize: 10, totalCount: 20, totalPages: 2 });
      render();
    };

    render();
    http.expectOne(req => req.url === '/api/Departments').flush({
      departments: [{ id: 7, name: 'Science' }, { id: 8, name: 'Arts' }], page: 1, totalPages: 1,
    });
    page(1, '7');
    expect(Array.from(root.querySelectorAll('button')).find(button => button.textContent?.trim() === 'Export CSV')?.disabled)
      .toBe(false);
    const options = root.querySelectorAll<HTMLInputElement>('app-checkbox-multi-select input[type="checkbox"]');
    expect(options[0].checked).toBe(true);
    root.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click();
    render();
    page(2, '7');

    const choose = async (index: number) => {
      options[index].click();
      await harness.fixture.whenStable();
      render();
    };
    await choose(1);
    http.expectOne(req => req.url === '/api/Programmes' &&
      req.params.getAll('departmentIds')?.join(',') === '7,8' &&
      !req.params.has('departmentId') && req.params.get('page') === '1').flush({
      programmes: [programme], page: 1, pageSize: 10, totalCount: 1, totalPages: 1,
    });
    await choose(0);
    page(1, '8');

    const sortStudents = () => Array.from(root.querySelectorAll('th button'))
      .find(button => button.textContent?.trim() === 'Students') as HTMLButtonElement;
    sortStudents().click();
    render();
    page(1, '8', 'studentCount');
    sortStudents().click();
    render();
    page(1, '8', 'studentCount', true);

    await choose(1);
    page(1, null, 'studentCount', true);
    const search = root.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value = 'BSC-CS';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    const lookup = await vi.waitFor(() => http.expectOne(req =>
      req.url === '/api/Programmes' && req.params.get('pageSize') === '100'));
    lookup.flush({ page: 1, totalPages: 1, programmes: [programme, { ...programme, id: 22, code: 'OTHER' }] });
    render();
    expect(root.querySelectorAll('tbody tr')).toHaveLength(1);
  });

  it('creates, updates, and deletes programmes from the directory', async () => {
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
    const harness = await RouterTestingHarness.create('/admin/programmes?departmentId=7');
    const root = harness.routeNativeElement!;
    const http = TestBed.inject(HttpTestingController);
    const click = (selector: string) => root.querySelector<HTMLButtonElement>(selector)!.click();
    const button = (label: string) => Array.from(root.querySelectorAll('button'))
      .find(item => item.textContent?.trim() === label)!;
    const submit = () => root.querySelector('form#programme-editor')!
      .dispatchEvent(new Event('submit', { cancelable: true }));
    const enter = (selector: string, value: string) => {
      const input = root.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const readPage = async (rows: typeof programme[]) => {
      await harness.fixture.whenStable();
      http.expectOne(req => req.url === '/api/Programmes' && req.method === 'GET').flush({
        programmes: rows, page: 1, pageSize: 10, totalCount: rows.length, totalPages: rows.length ? 1 : 0,
      });
      harness.detectChanges();
    };
    http.expectOne(req => req.url === '/api/Departments').flush({
      departments: [{ id: 7, name: 'Science' }], page: 1, totalPages: 1,
    });
    await readPage([]);
    button('Add programme').click();
    harness.detectChanges();
    enter('#programme-name', 'Computing');
    enter('#programme-code', 'BSC-CS');
    submit();
    const create = http.expectOne({ method: 'POST', url: '/api/Programmes' });
    expect(create.request.body).toMatchObject({ name: 'Computing', departmentId: 7, degreeType: 'B.Sc.' });
    create.flush(programme);
    await readPage([programme]);
    click('button[aria-label="Edit"]');
    harness.detectChanges();
    expect(root.querySelector('#programme-name')).toHaveProperty('value', 'Computing');
    enter('#programme-name', 'Applied Computing');
    submit();
    const update = http.expectOne({ method: 'PUT', url: '/api/Programmes/21' });
    expect(update.request.body.name).toBe('Applied Computing');
    const edited = { ...programme, name: 'Applied Computing' };
    update.flush(edited);
    await readPage([edited]);
    click('button[aria-label="Delete"]');
    harness.detectChanges();
    button('Delete programme').click();
    http.expectOne({ method: 'DELETE', url: '/api/Programmes/21' }).flush(null);
    await readPage([]);
  });

  it('opens the Students tab directly and filters the programme roster by level', async () => {
    const harness = await RouterTestingHarness.create('/admin/programmes/21?view=students');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/Programmes/21').flush({
      ...programme, facultyId: 3, facultyName: 'Faculty of Science', studentCount: 1,
      studentCountsByLevel: [{ level: 200, studentCount: 1 }],
    });
    const fetch = (level: string | null) => http.expectOne(req =>
      req.url === '/api/Programmes/21/students' && req.params.get('level') === level &&
      req.params.get('page') === '1');
    const data = {
      page: 1, pageSize: 10, totalPages: 1, totalCount: 1,
      students: [{ id: 2, firstName: 'Ada', lastName: 'Okafor', level: 200, admissionYear: 2025, matricNumber: 'CS/1' }],
    };
    TestBed.tick();
    fetch(null).flush(data);
    TestBed.tick();
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.button-tabs a[aria-current="page"]')?.textContent).toContain('Students');
    expect(root.querySelector('tbody a[href="/admin/students/2"]')?.textContent).toContain('Ada Okafor');
    expect(root.querySelector('tbody')?.textContent).toContain('2025/2026');
    const level = root.querySelector<HTMLSelectElement>('select')!;
    expect(Array.from(level.options, option => option.value)).toEqual(['', '100', '200', '300', '400']);
    level.value = '200';
    level.dispatchEvent(new Event('change'));
    TestBed.tick();
    fetch('200').flush(data);
    await harness.navigateByUrl('/admin/students/2');
    http.expectOne('/api/Students/2').flush({ ...data.students[0], userId: 11, programmeId: 21,
      programmeName: 'Computing', email: 'ada@example.test' });
    TestBed.tick();
    http.expectOne('/api/Programmes/21').flush(programme);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Ada Okafor');
  });

  it.each(['curriculum', 'students'])('shares the cached session across direct %s, tabs and the directory', async view => {
    TestBed.overrideProvider(AcademicSessionService, {
      useFactory: (http: HttpClient, auth: AuthService) => new AcademicSessionService(http, auth),
      deps: [HttpClient, AuthService],
    });
    const harness = await RouterTestingHarness.create('/admin/programmes/21?view=' + view);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/Programmes/21').flush(programme);
    TestBed.tick();
    http.expectOne(req => req.url === '/api/AcademicSessions').flush({ academicSessions: [{ name: '2026/2027' }] });
    const roster = () => http.expectOne(req => req.url === '/api/Programmes/21/students')
      .flush({ students: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0 });
    const curriculum = () => http.expectOne('/api/Programmes/21/curriculum').flush(emptyPlan);
    if (view === 'students') roster();
    else curriculum();
    harness.detectChanges();
    const label = () => harness.routeNativeElement?.querySelector('app-page-header .workspace')?.textContent?.trim();
    expect(label()).toBe('ADMIN PORTAL · 2026/2027');
    await harness.navigateByUrl('/admin/programmes/21?view=' + (view === 'students' ? 'curriculum' : 'students'));
    if (view === 'curriculum') roster();
    else curriculum();
    expect(label()).toBe('ADMIN PORTAL · 2026/2027');
    await harness.navigateByUrl('/admin/programmes');
    http.expectOne(req => req.url === '/api/Departments').flush({ departments: [], page: 1, totalPages: 0 });
    http.expectOne(req => req.url === '/api/Programmes').flush({
      programmes: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0,
    });
    harness.detectChanges();
    expect(label()).toBe('ADMIN PORTAL · 2026/2027');
    http.expectNone(req => req.url === '/api/AcademicSessions');
  });

  it('saves undergraduate courses across picker pages, recovers from a batch conflict, and edits and removes individual rows', async () => {
    const harness = await RouterTestingHarness.create('/admin/programmes/21?view=curriculum');
    const http = TestBed.inject(HttpTestingController);
    const render = () => { harness.detectChanges(); TestBed.tick(); };
    const root = harness.routeNativeElement!;
    const plan = { ...emptyPlan, isConfigured: true, validSlots: [firstSlot, secondSlot] };
    http.expectOne('/api/Programmes/21').flush(programme);
    render();
    const read = http.expectOne('/api/Programmes/21/curriculum');
    expect(read.request.headers.get('Authorization')).toBe('Bearer fixture-token');
    read.flush(plan);
    render();
    http.expectOne('/api/Programmes/21/curriculum?level=100&semesterPosition=1').flush(plan);
    render();
    expect(root.textContent).toContain('No courses assigned to this slot.');
    root.querySelectorAll<HTMLInputElement>('input[name="curriculum-semester"]')[1].click();
    render();
    const sliceUrl = '/api/Programmes/21/curriculum?level=100&semesterPosition=2';
    http.expectOne(sliceUrl).flush(plan);
    render();
    const button = (label: string) => Array.from(root.querySelectorAll('button'))
      .find(control => control.textContent?.trim() === label)!;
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
    button('Add courses').click();
    render();
    const saveButton = () => button('Save courses');
    const departments = () => http.expectOne(req => req.url === '/api/Departments').flush({
      page: 1, totalPages: 1, departments: [{ id: 7, name: 'Science' }, { id: 9, name: 'Statistics' }],
    });
    departments();
    expect(saveButton().disabled).toBe(true);
    const first = { id: 5, name: 'Algorithms', code: 'CSC101', departmentId: 7 };
    const second = { id: 6, name: 'Networks', code: 'CSC102', departmentId: 7 };
    const conflicting = { id: 7, name: 'Databases', code: 'CSC103', departmentId: 9, departmentName: 'Statistics' };
    const pickerPage = (page: number, courses: (typeof first)[]) => {
      http.expectOne(req => req.url === '/api/Courses' && req.params.get('departmentId') === '7' &&
        req.params.get('page') === String(page) && req.params.get('pageSize') === '10').flush({
        page, pageSize: 10, totalPages: 2, totalCount: 12, courses,
      });
      render();
    };
    const scope = root.querySelector('form#programme-curriculum-editor')!;
    expect(scope.textContent).toContain('100 Level');
    expect(scope.textContent).toContain('Second semester');
    const pick = (index: number) => root.querySelectorAll<HTMLInputElement>(
      '[aria-label="Course catalogue picker"] ul input[type="checkbox"]')[index].click();
    const previous = { ...assignment, ...firstSlot, assignmentId: 18, courseId: 8, code: 'CSC100', name: 'Foundations' };
    http.expectOne('/api/Programmes/21/curriculum').flush({ ...plan, courses: [previous] });
    pickerPage(1, [first, { id: 8, name: 'Foundations', code: 'CSC100', departmentId: 7 }]);
    const previousOption = root.querySelectorAll<HTMLInputElement>('[aria-label="Course catalogue picker"] ul input[type="checkbox"]')[1];
    expect(previousOption.disabled).toBe(true);
    expect(previousOption.checked).toBe(false);
    expect(previousOption.closest('label')?.textContent).toContain('First semester');
    pick(0);
    render();
    root.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click();
    render();
    pickerPage(2, [second]);
    pick(0);
    render();
    const picker = root.querySelector('app-checkbox-multi-select')!;
    const departmentSearch = picker.querySelector<HTMLInputElement>('input[type="search"]')!;
    departmentSearch.value = 'stat';
    departmentSearch.dispatchEvent(new Event('input'));
    render();
    const statistics = picker.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    const search = root.querySelector<HTMLInputElement>('[aria-label="Search course catalogue"]')!;
    statistics.click();
    search.value = 'Statistics';
    search.dispatchEvent(new Event('input'));
    render();
    const crossDepartment = http.expectOne(req => req.url === '/api/Courses' && req.params.has('departmentIds'));
    expect(crossDepartment.request.params.getAll('departmentIds')).toEqual(['7', '9']);
    expect(crossDepartment.request.params.has('departmentId')).toBe(false);
    expect(crossDepartment.request.params.get('searchTerm')).toBe('Statistics');
    expect(crossDepartment.request.params.get('page')).toBe('1');
    crossDepartment.flush({ page: 1, pageSize: 10, totalCount: 1, totalPages: 1, courses: [conflicting] });
    render();
    pick(0);
    render();
    const type = root.querySelector<HTMLSelectElement>('[aria-label="Classification for CSC102"]')!;
    type.value = 'Elective';
    type.dispatchEvent(new Event('change'));
    const submit = () => root.querySelector('#programme-curriculum-editor')!
      .dispatchEvent(new Event('submit', { cancelable: true }));
    const bulkUrl = '/api/Programmes/21/curriculum/assignments/bulk';
    const selections = [
      { courseId: 5, classification: 'Compulsory' }, { courseId: 6, classification: 'Elective' },
    ];
    submit();
    submit();
    const conflict = http.expectOne({ method: 'POST', url: bulkUrl });
    expect(conflict.request.body).toEqual({
      level: 100, semesterPosition: 2, courses: [...selections, { courseId: 7, classification: 'Compulsory' }],
    });
    conflict.flush({ detail: 'Databases already belongs to another semester.', courseIds: [7] },
      { status: 409, statusText: 'Conflict' });
    render();
    http.expectNone(sliceUrl);
    expect(scope.textContent).toContain('Databases already belongs to another semester.');
    expect(scope.querySelector('.bg-danger-surface')?.textContent).toContain('CSC103');
    expect(type.value).toBe('Elective');
    expect(scope.querySelectorAll('[aria-label="Selected courses"] select')).toHaveLength(3);
    root.querySelector<HTMLButtonElement>('[aria-label="Remove CSC103"]')!.click();
    render();
    submit();
    const save = http.expectOne({ method: 'POST', url: bulkUrl });
    expect(save.request.body).toEqual({ level: 100, semesterPosition: 2, courses: selections });
    const secondAssignment = { ...assignment, assignmentId: 20, courseId: 6, name: 'Networks', code: 'CSC102',
      creditUnits: 2, classification: 'Elective' };
    save.flush([assignment, secondAssignment], { status: 201, statusText: 'Created' });
    render();
    http.expectOne(sliceUrl).flush({
      ...plan, courses: [assignment, secondAssignment], totals: { courseCount: 2, creditUnits: 5 },
    });
    render();
    expect(root.querySelector('form#programme-curriculum-editor')).toBeNull();
    expect(root.textContent).toContain('5 credit units');
    expect(root.querySelector('a[href="/admin/courses/6"]')?.textContent).toContain('CSC102');
    expect(root.querySelector('a[href="/admin/courses/5"]')?.textContent).toContain('CSC101');
    button('Add courses').click();
    render();
    departments();
    http.expectOne('/api/Programmes/21/curriculum').flush({ ...plan, courses: [previous, assignment, secondAssignment] });
    pickerPage(1, [first]);
    const savedOption = root.querySelector<HTMLInputElement>('[aria-label="Course catalogue picker"] ul input[type="checkbox"]')!;
    expect(savedOption.checked).toBe(true);
    expect(savedOption.disabled).toBe(true);
    const selected = root.querySelector('[aria-label="Selected courses"]')!;
    expect(selected.textContent).toContain('Algorithms');
    expect(selected.textContent).toContain('Networks');
    expect(selected.textContent).toContain('Elective');
    expect(saveButton().disabled).toBe(true);
    button('Cancel').click();
    render();
    root.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
    render();
    http.expectOne(req => req.url === '/api/Courses' && req.params.get('departmentId') === '7').flush({
      page: 1, totalPages: 1, courses: [{ id: 5, name: 'Algorithms', code: 'CSC101', departmentId: 7 }],
    });
    render();
    const classification = root.querySelector<HTMLSelectElement>('#curriculum-classification')!;
    classification.value = 'Elective';
    classification.dispatchEvent(new Event('change'));
    submit();
    const update = http.expectOne({ method: 'PUT', url: '/api/Programmes/21/curriculum/assignments/19' });
    expect(update.request.body).toEqual({ ...secondSlot, courseId: 5, classification: 'Elective' });
    update.flush({ ...assignment, classification: 'Elective' });
    render();
    http.expectOne(sliceUrl).flush({
      ...plan, courses: [{ ...assignment, classification: 'Elective' }], totals: { courseCount: 1, creditUnits: 3 },
    });
    render();
    expect(root.querySelector('tbody')?.textContent).toContain('Elective');
    root.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!.click();
    render();
    button('Remove assignment').click();
    http.expectOne({ method: 'DELETE', url: '/api/Programmes/21/curriculum/assignments/19' }).flush(null);
    render();
    http.expectOne(sliceUrl).flush(plan);
    render();
    expect(root.textContent).toContain('No courses assigned to this slot.');
  });

  it('keeps every postgraduate slot when editing a plan and uses studyYear for the selected slice', async () => {
    const harness = await RouterTestingHarness.create('/admin/programmes/21?view=curriculum');
    const http = TestBed.inject(HttpTestingController);
    const root = harness.routeNativeElement!;
    const render = () => { harness.detectChanges(); TestBed.tick(); };
    const url = '/api/Programmes/21/curriculum';
    http.expectOne('/api/Programmes/21').flush({ ...programme, studyType: 'Postgraduate', degreeType: 'M.Sc.' });
    render();
    http.expectOne(url).flush(emptyPlan);
    render();
    expect(root.textContent).toContain('Configure plan');
    expect(root.textContent).not.toContain('No courses assigned to this slot.');
    const validSlots = [
      { level: null, studyYear: 1, semesterPosition: 1 },
      { level: null, studyYear: 2, semesterPosition: 2 },
    ];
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
    const button = (label: string) => Array.from(root.querySelectorAll('button'))
      .find(control => control.textContent?.trim() === label)!;
    const submit = () => root.querySelector('#programme-curriculum-editor')!
      .dispatchEvent(new Event('submit', { cancelable: true }));
    button('Configure plan').click();
    render();
    button('Add slot').click();
    render();
    const year = root.querySelector<HTMLInputElement>('#plan-year-1')!;
    year.value = '2';
    year.dispatchEvent(new Event('input'));
    const semester = root.querySelector<HTMLSelectElement>('#plan-semester-1')!;
    semester.selectedIndex = 1;
    semester.dispatchEvent(new Event('change'));
    submit();
    const plan = { ...emptyPlan, isConfigured: true, validSlots };
    const expected = { slots: validSlots.map(({ studyYear, semesterPosition }) => ({ studyYear, semesterPosition })) };
    const saved = http.expectOne({ method: 'PUT', url: url + '/plan' });
    expect(saved.request.body).toEqual(expected);
    saved.flush(plan);
    render();
    http.expectOne(url).flush(plan);
    render();
    http.expectOne(url + '?studyYear=1&semesterPosition=1').flush(plan);
    render();
    const period = root.querySelector<HTMLSelectElement>('select')!;
    period.value = '1';
    period.dispatchEvent(new Event('change'));
    render();
    http.expectOne(url + '?studyYear=2&semesterPosition=2').flush(plan);
    render();
    expect(root.querySelectorAll('input[name="curriculum-semester"]')).toHaveLength(1);
    button('Add courses').click();
    render();
    http.expectOne(req => req.url === '/api/Departments').flush({ page: 1, totalPages: 0, departments: [] });
    http.expectOne(url).flush(plan);
    http.expectOne(req => req.url === '/api/Courses' && req.params.get('departmentId') === '7').flush({
      page: 1, pageSize: 10, totalPages: 1, totalCount: 1,
      courses: [{ id: 5, name: 'Algorithms', code: 'CSC101', departmentId: 7 }],
    });
    render();
    root.querySelector<HTMLInputElement>('[aria-label="Course catalogue picker"] ul input[type="checkbox"]')!.click();
    render();
    submit();
    const add = http.expectOne({ method: 'POST', url: url + '/assignments/bulk' });
    expect(add.request.body).toEqual({ studyYear: 2, semesterPosition: 2,
      courses: [{ courseId: 5, classification: 'Compulsory' }] });
    add.flush([{ ...assignment, level: null, studyYear: 2 }], { status: 201, statusText: 'Created' });
    render();
    http.expectOne(url + '?studyYear=2&semesterPosition=2').flush(plan);
    render();
    button('Edit plan').click();
    render();
    submit();
    const update = http.expectOne({ method: 'PUT', url: url + '/plan' });
    expect(update.request.body).toEqual(expected);
    update.flush({ detail: 'This slot is in use.' }, { status: 409, statusText: 'Conflict' });
    render();
    expect(root.textContent).toContain('This slot is in use.');
  });

  it('renders the reverse placement on Course Details', async () => {
    const harness = await RouterTestingHarness.create('/admin/courses/5');
    const http = TestBed.inject(HttpTestingController);
    const offerings = http.expectOne(req => req.url === '/api/CourseOfferings');
    expect(offerings.request.params.get('courseId')).toBe('5');
    expect(offerings.request.params.get('pageSize')).toBe('3');
    expect(offerings.request.params.get('sortBy')).toBe('semesterStartDate');
    expect(offerings.request.params.get('sortDescending')).toBe('true');
    offerings.flush({ courseOfferings: [{
      id: 4, courseId: 5, academicSessionName: '2026/2027',
      semesterName: 'First semester', teacherName: 'Amina Bello',
    }] });
    http.expectOne('/api/Courses/5').flush({
      id: 5, name: 'Algorithms', code: 'CSC101', creditUnits: 3,
      departmentId: 7, departmentName: 'Science', facultyId: 3, facultyName: 'Faculty of Science',
    });
    http.expectOne('/api/Courses/5/curriculum-placements').flush({
      courseId: 5, placements: [{ ...assignment, programmeId: 21, programmeName: 'Computing', programmeCode: 'BSC-CS' }],
    });
    http.expectOne(req => req.url === '/api/Programmes' && req.params.get('departmentId') === '7')
      .flush({ page: 1, totalPages: 1, programmes: [programme] });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('a[href="/admin/faculties/3"]')?.textContent).toContain('Faculty of Science');
    expect(page.querySelector('a[href="/admin/departments/7"]')?.textContent).toContain('Science');
    expect(page.querySelector('a[href="/admin/programmes/21?view=curriculum"]')?.textContent).toContain('B.Sc. Computing');
    expect(page.textContent).toContain('100 Level');
    expect(page.textContent).toContain('Second semester');
    expect(page.textContent).toContain('Compulsory');
    expect(page.querySelector('[aria-label="Recent offerings"]')?.textContent).toContain('Amina Bello');
    expect(page.querySelector('a[href="/admin/course-offerings/4"]')?.textContent).toContain('2026/2027');
    expect(page.querySelector('[aria-label="Related information"]')?.textContent).toContain('Coming Soon');

    await harness.navigateByUrl('/admin/courses/5?view=offerings&page=2');
    const courseOfferings = http.expectOne(request => request.url === '/api/CourseOfferings');
    expect(courseOfferings.request.params.get('courseId')).toBe('5');
    expect(courseOfferings.request.params.get('page')).toBe('2');
    expect(courseOfferings.request.params.get('pageSize')).toBe('10');
    courseOfferings.flush({ page: 2, pageSize: 10, totalCount: 11, totalPages: 2, courseOfferings: [] });
    harness.detectChanges();
    expect(page.textContent).toContain('This course has no offerings.');
    expect(page.querySelector('a[href="/admin/course-offerings?courseId=5"]')).toBeTruthy();
  });

  it('uses one detail GET and displays a zero student count', async () => {
    const harness = await RouterTestingHarness.create('/admin/programmes/21');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne({ url: '/api/Programmes/21', method: 'GET' }).flush({
      ...programme, facultyId: 3, facultyName: 'Faculty of Science',
      studentCountsByLevel: [{ level: 100, studentCount: 0 }],
    });
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('h1')?.textContent).toContain('Computing');
    expect(root.querySelector('a[href="/admin/departments/7"]')?.textContent).toContain('Science');
    const metadata = root.querySelector('[heading-metadata]');
    expect(metadata?.textContent).toContain('BSC-CS');
    expect(metadata?.querySelector('a[href="/admin/faculties/3"]')?.textContent).toContain('Faculty of Science');
    expect(root.querySelector('[aria-label="Students by level"] app-metric-bars li')?.textContent).toContain('100 Level');
    expect(root.querySelector('[aria-label="Department"] a')?.getAttribute('href')).toBe('/admin/departments/7');
    expect(root.querySelector('[aria-label="Related information"]')?.textContent).toContain('Coming Soon');
    const students = Array.from(root.querySelectorAll('app-stat-card'))
      .find(card => card.querySelector('dt')?.textContent?.trim() === 'Students');
    expect(students?.querySelector('dd')?.textContent?.trim()).toBe('0');
  });
});
