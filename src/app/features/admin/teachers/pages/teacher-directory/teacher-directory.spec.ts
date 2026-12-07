import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { SearchableSelect } from '../../../../../shared/components/searchable-select/searchable-select';
import { AcademicSessionService } from '../../../academic-sessions/services/academic-session.service';
import { DepartmentService } from '../../../departments/services/department.service';
import { FacultyService } from '../../../faculties/services/faculty.service';
import { TeacherDirectory } from './teacher-directory';

describe('Teacher directory', () => {
  it('filters across teacher pages and shows a zero offering count for the current session', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: FacultyService, useValue: { overviewRecords: () => of([{ id: 1, name: 'Science' }]) } },
        { provide: DepartmentService, useValue: { list: () => of([{ id: 2, facultyId: 1, name: 'Physics' }]) } },
        { provide: AcademicSessionService, useValue: {
          latest: () => of(null),
          list: () => of([{ id: 8, name: 'Fixture session', startDate: '2000-01-01', endDate: '2099-12-31' }]),
        } },
      ],
    });
    const fixture = TestBed.createComponent(TeacherDirectory);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    const request = (page: string) => http.expectOne(item => item.url === '/api/Teachers' && item.params.get('page') === page);
    request('1').flush({ page: 1, totalPages: 2, teachers: [
      { id: 4, firstName: 'Chidi', lastName: 'Ayo', email: 'chidi@example.test', departmentId: 2, departmentName: 'Physics', isActive: true },
    ] });
    request('2').flush({ page: 2, totalPages: 2, teachers: [
      { id: 7, firstName: 'Ada', lastName: 'Bello', email: 'ada@example.test', departmentId: 2, departmentName: 'Physics', isActive: false },
    ] });
    TestBed.tick();
    const counts = http.match(item => item.url === '/api/CourseOfferings');
    expect(counts).toHaveLength(2);
    for (const count of counts) {
      expect(count.request.params.get('academicSessionId')).toBe('8');
      count.flush({ totalCount: count.request.params.get('teacherId') === '7' ? 0 : 3 });
    }
    const filters = fixture.debugElement.queryAll(By.directive(SearchableSelect));
    filters[0].componentInstance.selectionChange.emit(1);
    filters[1].componentInstance.selectionChange.emit(2);
    const status: HTMLSelectElement = fixture.nativeElement.querySelector('select');
    status.value = '2';
    status.dispatchEvent(new Event('change'));
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[placeholder="Teacher name or email"]');
    input.value = 'ada@example.test';
    input.dispatchEvent(new Event('input'));
    TestBed.tick();
    const offering = http.expectOne(item => item.url === '/api/CourseOfferings');
    expect(offering.request.params.get('teacherId')).toBe('7');
    offering.flush({ totalCount: 0 });
    fixture.detectChanges();
    const table: HTMLTableSectionElement = fixture.nativeElement.querySelector('tbody');
    expect(table.rows).toHaveLength(1);
    expect(table.rows[0].textContent).toContain('Ada Bello');
    expect(table.rows[0].cells[3].textContent?.trim()).toMatch(/Current session offerings\s+0$/);
    http.verify();
  });
});
