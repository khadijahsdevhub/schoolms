import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { SearchableSelect } from '../../shared/components/searchable-select/searchable-select';
import { AcademicSessionService } from '../admin/academic-sessions/services/academic-session.service';
import { SemesterService } from '../admin/semesters/services/semester.service';
import { EnrollmentDirectory } from './pages/enrollment-directory/enrollment-directory';

const summary = {
  scope: { semesterId: 8 },
  totals: { totalCount: 17, enrolledCount: 13, droppedCount: 4, completedCount: 0 },
  breakdown: [{
    courseOfferingId: 4, courseCode: 'CSC201', courseName: 'Data Structures',
    totalCount: 12, enrolledCount: 8, droppedCount: 4, completedCount: 0,
  }],
};
const empty = { page: 1, pageSize: 10, totalCount: 0, totalPages: 0, enrollments: [] };

describe('SchoolAdmin enrollment views', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'admin/enrollments', component: EnrollmentDirectory },
          { path: 'admin/enrollments/offering/:offeringId', component: EnrollmentDirectory, data: { roster: true } },
        ]),
        provideHttpClient(), provideHttpClientTesting(),
        { provide: AcademicSessionService, useValue: { latest: () => of(null) } },
        { provide: SemesterService, useValue: { list: () => of([{ id: 8, name: 'First Semester' }]) } },
      ],
    });
  });

  it('applies combined directory filters and resets the page', async () => {
    const harness = await RouterTestingHarness.create('/admin/enrollments?semesterId=8');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/Enrollments/overview?semesterId=8').flush(summary);
    const list = () => http.expectOne(request => request.url === '/api/Enrollments');
    const first = list();
    expect(first.request.params.get('semesterId')).toBe('8');
    first.flush({ ...empty, totalCount: 12, totalPages: 2 });
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    root.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click();
    TestBed.tick();
    const second = list();
    expect(second.request.params.get('page')).toBe('2');
    const offering: SearchableSelect = harness.fixture.debugElement.query(By.directive(SearchableSelect)).componentInstance;
    offering.selectionChange.emit(4);
    const status = root.querySelectorAll('select')[1];
    status.value = 'Dropped';
    status.dispatchEvent(new Event('change'));
    const search = root.querySelector<HTMLInputElement>('input[placeholder="Student name or matric number"]')!;
    search.value = 'Ada Bello';
    search.dispatchEvent(new Event('input'));
    TestBed.tick();
    expect(second.cancelled).toBe(true);
    const filtered = list();
    expect(['page', 'semesterId', 'courseOfferingId', 'status', 'searchTerm'].map(key => filtered.request.params.get(key)))
      .toEqual(['1', '8', '4', 'Dropped', 'Ada Bello']);
    filtered.flush(empty);
    harness.detectChanges();
    expect(root.textContent).toContain('No enrollments match the selected filters.');
    http.verify();
  });

  it('keeps full-offering status totals while filtering the roster', async () => {
    const harness = await RouterTestingHarness.create('/admin/enrollments/offering/4');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/CourseOfferings/4').flush({ id: 4, semesterId: 8, courseCode: 'CSC201', courseName: 'Data Structures' });
    TestBed.tick();
    http.expectOne('/api/Enrollments/overview?semesterId=8').flush(summary);
    const list = () => http.expectOne(request => request.url === '/api/Enrollments');
    list().flush({ ...empty, totalCount: 12, totalPages: 2 });
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    const pick = (text: string) => [...root.querySelectorAll('button')].find(button => button.textContent?.trim() === text)!;
    pick('Completed (0)').click();
    TestBed.tick();
    const filtered = list();
    expect(filtered.request.params.get('status')).toBe('Completed');
    expect(filtered.request.params.get('courseOfferingId')).toBe('4');
    filtered.flush(empty);
    harness.detectChanges();
    expect(pick('All students (12)')).toBeTruthy();
    expect(pick('Dropped (4)')).toBeTruthy();
    http.expectNone('/api/Enrollments/overview?semesterId=8');
    http.verify();
  });
});
