import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { AcademicSessionService } from '../../../admin/academic-sessions/services/academic-session.service';
import { CourseOfferingService } from '../../../admin/course-offerings/services/course-offering.service';
import { ClassSessionDirectory } from './class-session-directory';

describe('Class session directory', () => {
  it('applies offering and inclusive WAT date filters to a paginated request', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'admin/class-sessions', component: ClassSessionDirectory }]),
        provideHttpClient(), provideHttpClientTesting(),
        { provide: AcademicSessionService, useValue: { latest: () => of(null) } },
        { provide: CourseOfferingService, useValue: { lookup: () => of([
          { id: 9, courseCode: 'CSC201', courseName: 'Data Structures', semesterName: 'First Semester' },
        ]) } },
      ],
    });
    const harness = await RouterTestingHarness.create('/admin/class-sessions?courseOfferingId=9');
    const http = TestBed.inject(HttpTestingController);
    const request = () => http.expectOne(item => item.url === '/api/ClassSessions');
    expect(request().request.params.get('courseOfferingId')).toBe('9');
    const root = harness.routeNativeElement!;
    const inputs = root.querySelectorAll<HTMLInputElement>('input[type="date"]');
    for (const input of inputs) {
      input.value = '2026-12-04';
      input.dispatchEvent(new Event('change'));
    }
    TestBed.tick();
    const filtered = request();
    expect(['courseOfferingId', 'page', 'from', 'to'].map(key => filtered.request.params.get(key)))
      .toEqual(['9', '1', '2026-12-03T23:00:00.000Z', '2026-12-04T23:00:00.000Z']);
    filtered.flush({ page: 1, pageSize: 10, totalCount: 1, totalPages: 1, classSessions: [
      { id: 4, topic: 'Linked lists', startTime: '2026-12-04T09:00:00Z', endTime: '2026-12-04T10:00:00Z' },
    ] });
    harness.detectChanges();
    expect(root.querySelector('a[href="/admin/class-sessions/4"]')?.textContent).toContain('Linked lists');
    http.verify();
  });
});
