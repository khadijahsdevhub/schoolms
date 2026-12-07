import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { AcademicSessionService } from '../admin/academic-sessions/services/academic-session.service';
import { ADMIN_ROUTES } from '../admin/admin.routes';
import { CourseOfferingService } from '../admin/course-offerings/services/course-offering.service';
import { SemesterService } from '../admin/semesters/services/semester.service';

const session = {
  id: 7, topic: 'Linked lists', courseCode: 'CSC201', courseName: 'Data Structures', courseOfferingId: 9,
  semesterName: 'First semester', teacherName: 'Instructor', startTime: '2020-12-04T09:00:00Z', endTime: '2020-12-04T10:00:00Z',
  expectedCount: 2, markedCount: 1, recordedCount: 1, coverage: 'PartiallyMarked',
};
const overview = {
  totals: { sessionsWithMarks: 1, fullyMarkedSessions: 0, recordedCount: 3, verifiedMarkedCount: 1,
    verifiedExpectedCount: 2, verifiedUnmarkedCount: 1, upcomingSessions: 0, unknownRosterSessions: 1 },
  markingCoverage: 0.5, presentRate: 0, recentSessions: [session],
};
const page = { page: 1, pageSize: 25, totalCount: 2, totalPages: 2 };
const original = { studentId: 1, studentName: 'Student One', matricNumber: 'M1', eligibility: 'expected',
  mark: { id: 12, status: 'Present', version: 'AQAAAAAAAAA=' } };
const unmarked = { studentId: 2, studentName: 'Student Two', matricNumber: 'M2', eligibility: 'expected', mark: null };
const register = { ...page, session, rosterState: 'verified',
  totals: { expectedCount: 2, recordedCount: 1, unmarkedCount: 1, outsideRosterMarkedCount: 0 },
  students: [original] };
const registerUrl = '/api/Attendances/class-session/7/register';
const marksUrl = '/api/Attendances/class-session/7/marks';

function button(root: ParentNode, label: string): HTMLButtonElement {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button'))
    .find(item => item.textContent?.trim() === label)!;
}

function enter(input: HTMLInputElement | HTMLSelectElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input'));
}

describe('Admin attendance', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal ??= function () { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close ??= function () { this.removeAttribute('open'); };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'admin', children: ADMIN_ROUTES }]),
        provideHttpClient(), provideHttpClientTesting(),
        { provide: AcademicSessionService, useValue: { latest: () => of(null) } },
        { provide: CourseOfferingService, useValue: { lookup: () => of([]), getById: () => of(undefined) } },
        { provide: SemesterService, useValue: { list: () => of([]) } },
      ],
    });
  });

  it('uses full-scope overview metrics and renders unavailable percentages for an empty scope', async () => {
    const harness = await RouterTestingHarness.create('/admin/attendance');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/Attendances/overview').flush(overview);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.textContent).toContain('50%');
    expect(root.textContent).toContain('0%');
    expect(root.querySelector('a[href^="/admin/attendance/sessions/7"]')?.textContent).toContain('Linked lists');
    await harness.navigateByUrl('/admin/attendance?semesterId=9');
    http.expectOne('/api/Attendances/overview?semesterId=9').flush({
      ...overview, markingCoverage: null, presentRate: null, recentSessions: [],
    });
    harness.detectChanges();
    expect(root.textContent).toContain('Unavailable');
    expect(root.textContent).toContain('No sessions match');
    http.verify();
  });

  it('applies UTC date filters, restores directory paging, and distinguishes missing counts from zero', async () => {
    const harness = await RouterTestingHarness.create('/admin/attendance/directory?page=2');
    const http = TestBed.inject(HttpTestingController);
    const directory = () => http.expectOne(req => req.url === '/api/Attendances/sessions');
    const initial = directory();
    expect(initial.request.params.get('page')).toBe('2');
    expect(initial.request.params.get('sortDescending')).toBe('true');
    initial.flush({ ...page, page: 2, sessions: [] });
    const root = harness.routeNativeElement!;
    for (const input of root.querySelectorAll<HTMLInputElement>('input[type=date]')) enter(input, '2026-12-04');
    enter(root.querySelector<HTMLSelectElement>('[formControlName=coverage]')!, 'UnknownRoster');
    button(root, 'Apply').click();
    await harness.fixture.whenStable();
    TestBed.tick();
    const filtered = directory();
    expect(['page', 'from', 'to', 'coverage'].map(key => filtered.request.params.get(key)))
      .toEqual(['1', '2026-12-03T23:00:00.000Z', '2026-12-04T23:00:00.000Z', 'UnknownRoster']);
    filtered.flush({ ...page, sessions: [
      { ...session, expectedCount: null, markedCount: null, coverage: 'UnknownRoster' },
      { ...session, id: 8, expectedCount: 0, markedCount: 0, coverage: 'NoStudentsExpected' },
    ] });
    harness.detectChanges();
    expect(root.textContent).toContain('Roster unavailable');
    expect(root.textContent).toContain('— / —');
    expect(root.textContent).toContain('0 / 0');
    const url = '/admin/attendance/directory?coverage=PartiallyMarked&page=2';
    await harness.navigateByUrl(url);
    directory().flush({ ...page, page: 2, sessions: [session] });
    harness.detectChanges();
    const link = root.querySelector('a[href^="/admin/attendance/sessions/7"]')!;
    await harness.navigateByUrl(link.getAttribute('href')!);
    http.expectOne(req => req.url === registerUrl).flush(register);
    harness.detectChanges();
    const backLink = harness.routeNativeElement!.querySelector('a[href^="/admin/attendance/directory"]')!;
    const backUrl = new URL(backLink.getAttribute('href')!, 'http://localhost');
    expect(backUrl.searchParams.get('coverage')).toBe('PartiallyMarked');
    expect(backUrl.searchParams.get('page')).toBe('2');
    http.verify();
  });

  it('opens the same register from Class Session Details and corrects an unknown roster mark', async () => {
    const harness = await RouterTestingHarness.create('/admin/class-sessions/7');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/ClassSessions/7').flush(session);
    harness.detectChanges();
    const link = harness.routeNativeElement!.querySelector('a[href^="/admin/attendance/sessions/7"]')!;
    expect(link.textContent).toContain('View attendance');
    await harness.navigateByUrl(link.getAttribute('href')!);
    http.expectOne(req => req.url === registerUrl).flush({ ...register, rosterState: 'unknown',
      totals: { expectedCount: null, recordedCount: 1, unmarkedCount: null, outsideRosterMarkedCount: null } });
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.textContent).toContain('Historical eligibility is unavailable');
    expect(root.textContent).toContain('Unavailable');
    expect(root.querySelector('a[href="/admin/class-sessions/7"]')).toBeTruthy();
    button(root, 'Record attendance').click();
    harness.detectChanges();
    const select = root.querySelector<HTMLSelectElement>('dialog select[aria-label="Attendance for Student One"]')!;
    expect(select.value).toBe('Present');
    expect(select.disabled).toBe(false);
    http.verify();
  });

  it('labels provisional totals and disables creation until the roster is verified', async () => {
    const harness = await RouterTestingHarness.create('/admin/attendance/sessions/7');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(req => req.url === registerUrl).flush({ ...register, rosterState: 'provisional',
      students: [{ ...original, eligibility: 'outsideRoster' }, unmarked] });
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.textContent).toContain('Expected students (preview)');
    expect(root.textContent).toContain('Outside roster');
    button(root, 'Record attendance').click();
    harness.detectChanges();
    expect(root.querySelector<HTMLSelectElement>('dialog select[aria-label="Attendance for Student Two"]')?.disabled).toBe(true);
    http.verify();
  });

  it('retains drafts across pages and filters, reconciles conflicts, and refreshes after saving', async () => {
    const harness = await RouterTestingHarness.create('/admin/attendance/sessions/7?source=directory&page=2');
    const http = TestBed.inject(HttpTestingController);
    const read = () => http.expectOne(req => req.url === registerUrl);
    read().flush(register);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    button(root, 'Record attendance').click();
    harness.detectChanges();
    const dialog = root.querySelector('dialog')!;
    const mark = (student: string, value: string) => {
      enter(dialog.querySelector<HTMLSelectElement>('select[aria-label="Attendance for ' + student + '"]')!, value);
      harness.detectChanges();
    };
    mark('Student One', 'Late');
    dialog.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click();
    TestBed.tick();
    const secondPage = read();
    expect(secondPage.request.params.get('page')).toBe('2');
    secondPage.flush({ ...register, page: 2, students: [unmarked] });
    harness.detectChanges();
    mark('Student Two', 'Absent');
    enter(dialog.querySelector<HTMLInputElement>('input[type=search]')!, 'M2');
    enter(dialog.querySelector<HTMLSelectElement>('[formControlName=markStatus]')!, 'Unmarked');
    button(dialog, 'Apply filters').click();
    TestBed.tick();
    const filtered = read();
    expect(['page', 'searchTerm', 'markStatus', 'sortBy'].map(key => filtered.request.params.get(key)))
      .toEqual(['1', 'M2', 'Unmarked', 'studentName']);
    filtered.flush({ ...register, students: [unmarked] });
    harness.detectChanges();
    button(dialog, 'Matric number').click();
    TestBed.tick();
    const sorted = read();
    expect(sorted.request.params.get('sortBy')).toBe('matricNumber');
    expect(sorted.request.params.get('sortDescending')).toBe('false');
    sorted.flush({ ...register, students: [unmarked] });
    harness.detectChanges();
    const submit = (label = 'Save attendance') => {
      button(dialog, label).click();
      return http.expectOne(marksUrl);
    };
    const first = submit();
    expect(first.request.method).toBe('PUT');
    expect(first.request.body.marks).toEqual([
      { studentId: 1, status: 'Late', expectedVersion: 'AQAAAAAAAAA=' },
      { studentId: 2, status: 'Absent', expectedVersion: null },
    ]);
    const key = first.request.headers.get('Idempotency-Key');
    first.flush(null, { status: 503, statusText: 'Unavailable' });
    harness.detectChanges();
    const retry = submit('Retry save');
    expect(retry.request.headers.get('Idempotency-Key')).toBe(key);
    expect(retry.request.body).toEqual(first.request.body);
    retry.flush({ rowErrors: [{ index: 0, studentId: 1, code: 'StaleVersion' }] }, { status: 409, statusText: 'Conflict' });
    TestBed.tick();
    read().flush({ ...register, students: [unmarked] });
    harness.detectChanges();
    expect(dialog.textContent).toContain('Student One');
    button(dialog, 'Find student').click();
    TestBed.tick();
    const changed = { ...original, mark: { ...original.mark, status: 'Absent', version: 'AgAAAAAAAAA=' } };
    read().flush({ ...register, students: [changed] });
    harness.detectChanges();
    button(dialog, 'Keep draft').click();
    harness.detectChanges();
    const corrected = submit();
    expect(corrected.request.headers.get('Idempotency-Key')).not.toBe(key);
    expect(corrected.request.body.marks[0].expectedVersion).toBe('AgAAAAAAAAA=');
    corrected.flush({ rowErrors: [{ index: 1, studentId: 2, code: 'StudentNotExpected' }] }, { status: 400, statusText: 'Bad Request' });
    harness.detectChanges();
    expect(dialog.textContent).toContain('Student Two');
    expect(dialog.textContent).toContain('outside the verified roster');
    button(dialog, 'Discard edit').click();
    harness.detectChanges();
    submit().flush({ classSessionId: 7, marks: [] });
    TestBed.tick();
    const refreshed = read();
    expect(refreshed.request.params.get('searchTerm')).toBe('M1');
    refreshed.flush({ ...register, students: [{ ...changed, mark: { ...changed.mark, status: 'Late' } }] });
    harness.detectChanges();
    expect(root.textContent).toContain('Attendance saved.');
    const back = root.querySelector('a[href="/admin/attendance/directory?page=2"]')!;
    await harness.navigateByUrl(back.getAttribute('href')!);
    const directory = http.expectOne(req => req.url === '/api/Attendances/sessions');
    expect(directory.request.params.get('page')).toBe('2');
    directory.flush({ ...page, sessions: [{ ...session, markedCount: 2, coverage: 'FullyMarked' }] });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Fully marked');
    await TestBed.inject(Router).navigateByUrl('/admin/attendance');
    TestBed.tick();
    http.expectOne('/api/Attendances/overview').flush({ ...overview, recentSessions: [{ ...session, markedCount: 2, coverage: 'FullyMarked' }] });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Fully marked');
    http.verify();
  });
});
