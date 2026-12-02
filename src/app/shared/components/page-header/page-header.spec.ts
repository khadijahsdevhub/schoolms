import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { PageHeader } from './page-header';

describe('PageHeader academic session', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const label = (workspace: string) => {
    const fixture = TestBed.createComponent(PageHeader);
    fixture.componentRef.setInput('heading', 'Directory');
    fixture.componentRef.setInput('workspace', workspace);
    TestBed.tick();
    return () => fixture.nativeElement.querySelector('.workspace')?.textContent?.trim();
  };

  it('shows the admin label while loading and appends the latest session', () => {
    const text = label('ADMIN PORTAL');
    expect(text()).toBe('ADMIN PORTAL');
    TestBed.inject(HttpTestingController).expectOne(req => req.url === '/api/AcademicSessions')
      .flush({ academicSessions: [{ name: '2026/2027' }] });
    TestBed.tick();
    expect(text()).toBe('ADMIN PORTAL · 2026/2027');
  });

  it.each([false, true])('keeps the admin label if the session is missing or the lookup fails (%s)', failed => {
    const text = label('ADMIN PORTAL');
    const request = TestBed.inject(HttpTestingController).expectOne(req => req.url === '/api/AcademicSessions');
    if (failed) request.flush(null, { status: 500, statusText: 'Server Error' });
    else request.flush({ academicSessions: [] });
    TestBed.tick();
    expect(text()).toBe('ADMIN PORTAL');
  });

  it('preserves non-admin text without requesting an academic session', () => {
    expect(label('TEACHER PORTAL')()).toBe('TEACHER PORTAL');
    TestBed.inject(HttpTestingController).expectNone(req => req.url === '/api/AcademicSessions');
  });
});
