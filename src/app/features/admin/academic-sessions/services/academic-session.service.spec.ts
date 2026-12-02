import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../../core/auth/auth.service';
import { AcademicSession } from '../models/academic-session.model';
import { AcademicSessionService } from './academic-session.service';

describe('AcademicSessionService', () => {
  it('updates existing header subscribers after a successful write and preserves the cache on a blocked delete', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: AuthService, useValue: { getToken: () => 'test-token' } },
      ],
    });
    const service = TestBed.inject(AcademicSessionService);
    const http = TestBed.inject(HttpTestingController);
    const current: AcademicSession = { id: 1, name: '2026/2027', startDate: '2026-10-01', endDate: '2027-06-01' };
    const next: AcademicSession = { id: 2, name: '2027/2028', startDate: '2027-10-01', endDate: '2028-06-01' };
    const seen: (AcademicSession | null)[] = [];
    const subscription = service.latest().subscribe(session => seen.push(session));
    const latest = () => http.expectOne(request => request.method === 'GET'
      && request.url === '/api/AcademicSessions' && request.params.get('pageSize') === '1');
    latest().flush({ academicSessions: [current] });

    service.create({ name: next.name, startDate: next.startDate, endDate: next.endDate }).subscribe();
    http.expectOne({ method: 'POST', url: '/api/AcademicSessions' }).flush(next);
    latest().flush({ academicSessions: [next] });

    service.delete(next.id).subscribe({ error: () => {} });
    http.expectOne({ method: 'DELETE', url: '/api/AcademicSessions/2' })
      .flush({ detail: 'This session contains semesters.' }, { status: 409, statusText: 'Conflict' });
    expect(seen).toEqual([current, next]);
    http.verify();
    subscription.unsubscribe();
  });
});
