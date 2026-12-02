import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthInterceptor } from '../../../core/interceptors/auth.interceptor';
import { AcademicSessionService } from '../academic-sessions/services/academic-session.service';
import { DepartmentOverview } from '../departments/pages/department-overview/department-overview';
import { FacultyOverview } from '../faculties/pages/faculty-overview/faculty-overview';
import { overviewParams } from './overview-request';

it('deduplicates faculty IDs before choosing the request parameter format', () => {
  expect(overviewParams([7, 7]).toString()).toBe('facultyId=7');
  expect(overviewParams([7, 9, 7]).toString()).toBe('facultyIds=7&facultyIds=9');
});

describe.each([
  { label: 'faculty', endpoint: '/api/Faculties/overview', component: FacultyOverview },
  { label: 'department', endpoint: '/api/Departments/overview', component: DepartmentOverview },
])('$label overview', ({ label, endpoint, component }) => {
  const storageKey = label === 'faculty' ? 'schoolms_overview_faculties' : 'schoolms_overview_departments';
  beforeEach(() => {
    sessionStorage.removeItem(storageKey);
    sessionStorage.setItem('schoolms_access_token', 'fixture-token');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptorsFromDi()),
        { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
        provideHttpClientTesting(),
        { provide: AcademicSessionService, useValue: { latest: () => of(null) } },
      ],
    });
  });

  afterEach(() => {
    sessionStorage.removeItem('schoolms_access_token');
    sessionStorage.removeItem(storageKey);
    TestBed.inject(HttpTestingController).verify();
  });

  it('loads and refreshes the current scope, keeps all options, and ignores superseded results', () => {
    const fixture = TestBed.createComponent<unknown>(component);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const http = TestBed.inject(HttpTestingController);
    const options = [{ id: 7, name: 'Science' }, { id: 9, name: 'Arts' }, { id: 12, name: 'Education' }];
    const request = (ids: readonly number[]) => {
      const match = http.expectOne(req => req.url === endpoint && req.method === 'GET');
      const params = match.request.params;
      expect(match.request.headers.get('Authorization')).toBe('Bearer fixture-token');
      expect(params.keys()).toEqual(ids.length === 1 ? ['facultyId'] : ids.length ? ['facultyIds'] : []);
      expect(params.get('facultyId')).toBe(ids.length === 1 ? String(ids[0]) : null);
      expect(params.getAll('facultyIds')).toEqual(ids.length > 1 ? ids.map(String) : null);
      return match;
    };
    const load = (ids: readonly number[], includeRows = false) => {
      const faculties = options.filter(option => ids.includes(option.id)).map(option => ({
        ...option, name: 'Confirmed ' + option.name,
      }));
      request(ids).flush({
        scope: { facultyId: ids.length === 1 ? ids[0] : null,
          facultyName: ids.length === 1 ? faculties[0].name : null, faculties },
        totals: { facultyCount: 0, departmentCount: 0, programmeCount: 0, studentCount: 0, teacherCount: 0 },
        breakdown: includeRows ? options.concat(options).map((option, index) => ({
          id: index + 1,
          name: index < 2 ? 'General' : 'Row ' + index,
          facultyId: option.id, facultyName: option.name,
          studentCount: 0, teacherCount: 0,
        })) : [],
      });
      fixture.detectChanges();
    };
    const button = (title: string) => Array.from(root.querySelectorAll('button'))
      .find(control => control.textContent?.trim() === title) as HTMLButtonElement;
    const change = (position: number, checked: boolean) => {
      const checkbox = root.querySelectorAll<HTMLInputElement>('app-checkbox-multi-select input[type="checkbox"]')[position];
      checkbox.checked = checked;
      checkbox.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };

    http.expectOne('/api/Faculties?page=1&pageSize=100').flush({
      page: 1, totalPages: 2, faculties: options.slice(0, 1),
    });
    http.expectOne('/api/Faculties?page=2&pageSize=100').flush({
      page: 2, totalPages: 2, faculties: options.slice(1),
    });
    load([], true);
    expect(root.querySelectorAll('app-checkbox-multi-select input[type="checkbox"]')).toHaveLength(3);
    const optionSearch = root.querySelector<HTMLInputElement>('app-checkbox-multi-select input[type="search"]')!;
    optionSearch.value = 'Arts';
    optionSearch.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelectorAll('app-checkbox-multi-select input[type="checkbox"]')).toHaveLength(1);
    optionSearch.value = '';
    optionSearch.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const chart = root.querySelector('app-metric-bars')!;
    expect(chart.querySelectorAll('li')).toHaveLength(4);
    if (label === 'department') expect(chart.textContent).toContain('General (Arts)');
    expect(chart.querySelector('li')?.textContent).toContain('0');
    expect(Array.from(root.querySelectorAll('app-stat-card dd'), cell => cell.textContent?.trim()))
      .toEqual(['0', '0', '0', '0']);
    button('See more').click();
    fixture.detectChanges();
    expect(chart.querySelectorAll('li')).toHaveLength(6);
    expect(chart.querySelector('button')?.textContent).toContain('Show less');

    expect(button('Clear all')).toBeUndefined();

    change(0, true);
    const superseded = request([7]);
    change(1, true);
    expect(superseded.cancelled).toBe(true);
    expect(root.querySelectorAll('app-stat-card')).toHaveLength(0);
    load([7, 9]);
    expect(root.querySelector('summary')?.textContent).toContain('2 faculties selected');
    expect(root.querySelectorAll('app-checkbox-multi-select input[type="checkbox"]')).toHaveLength(3);
    root.querySelector<HTMLButtonElement>('[aria-label="Remove Confirmed Arts"]')!.click();
    load([7]);
    expect(root.querySelector('[aria-label="Remove Confirmed Science"]')).not.toBeNull();
    expect(root.querySelectorAll('input:checked')).toHaveLength(1);
    button('Clear all').click();
    load([]);
    expect(sessionStorage.getItem(storageKey)).toBeNull();
    expect(root.querySelectorAll('input:checked')).toHaveLength(0);
    expect(root.querySelector('summary')?.textContent).toContain('All faculties');
    expect(button('Clear all')).toBeUndefined();

    change(2, true);
    request([12]).flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(root.querySelectorAll('app-stat-card')).toHaveLength(0);
    expect(root.textContent).toContain('no longer available');
    button('Clear all').click();
    request([]).flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(root.querySelectorAll('app-stat-card')).toHaveLength(0);
    button('Retry').click();
    load([]);
  });

  it('restores the selection in a newly created page and clears it to All faculties', () => {
    sessionStorage.setItem(storageKey, '[7,9,7]');
    const fixture = TestBed.createComponent<unknown>(component);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const faculties = [{ id: 7, name: 'Science' }, { id: 9, name: 'Arts' }];
    http.expectOne('/api/Faculties?page=1&pageSize=100').flush({ page: 1, totalPages: 1, faculties });
    const totals = { facultyCount: 2, departmentCount: 0, programmeCount: 0, studentCount: 0, teacherCount: 0 };
    http.expectOne(endpoint + '?facultyIds=7&facultyIds=9')
      .flush({ scope: { faculties }, totals, breakdown: [] });
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('input:checked')).toHaveLength(2);
    expect(sessionStorage.getItem(storageKey)).toBe('[7,9]');
    root.querySelector<HTMLButtonElement>('[aria-label="Selected faculties"] button:last-child')!.click();
    http.expectOne(endpoint).flush({ scope: { faculties: [] }, totals, breakdown: [] });
    fixture.detectChanges();
    expect(root.querySelectorAll('input:checked')).toHaveLength(0);
    expect(sessionStorage.getItem(storageKey)).toBeNull();
  });
});
