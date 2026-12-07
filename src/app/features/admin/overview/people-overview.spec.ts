import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { SearchableSelect } from '../../../shared/components/searchable-select/searchable-select';
import { AcademicSessionService } from '../academic-sessions/services/academic-session.service';
import { DepartmentService } from '../departments/services/department.service';
import { FacultyService } from '../faculties/services/faculty.service';
import { ProgrammeService } from '../programmes/services/programme.service';
import { StudentOverview } from '../students/pages/student-overview/student-overview';
import { TeacherOverview } from '../teachers/pages/teacher-overview/teacher-overview';

describe('People overview analytics', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: AcademicSessionService, useValue: { latest: () => of(null) } },
        { provide: FacultyService, useValue: { overviewRecords: () => of([{ id: 1, name: 'Science' }, { id: 2, name: 'Arts' }]) } },
        { provide: DepartmentService, useValue: { list: () => of([{ id: 3, name: 'Physics', facultyId: 1 }]) } },
        { provide: ProgrammeService, useValue: { overviewProgrammeNames: () => of([
          { id: 4, code: 'PHY', name: 'Physics', degreeType: 'BSc', departmentId: 3 },
        ]) } },
      ],
    });
  });

  it('cascades student filters and cancels a previous scope request', () => {
    const fixture = TestBed.createComponent(StudentOverview);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    const all = http.expectOne('/api/Students/overview');
    const pick = (index: number, id: number) => {
      const control: SearchableSelect = fixture.debugElement.queryAll(By.directive(SearchableSelect))[index].componentInstance;
      control.selectionChange.emit(id);
      TestBed.tick();
    };
    const request = () => http.expectOne(call => call.url === '/api/Students/overview');
    pick(0, 1);
    expect(all.cancelled).toBe(true);
    expect(request().request.params.get('facultyId')).toBe('1');
    pick(1, 3);
    expect(request().request.params.get('departmentId')).toBe('3');
    pick(2, 4);
    const scoped = request();
    expect(scoped.request.params.get('programmeId')).toBe('4');
    scoped.flush({
      scope: { facultyId: 1, departmentId: 3, programmeId: 4 },
      totals: { studentCount: 0, activeStudentCount: 0, inactiveStudentCount: 0 },
      breakdown: { byLevel: [], byProgramme: [] },
    });
    fixture.detectChanges();
    expect(Array.from(fixture.nativeElement.querySelectorAll('app-stat-card dd'), (element: Element) =>
      element.textContent?.trim())).toEqual(['0', '0', '0']);
    pick(0, 2);
    const changed = request();
    expect(changed.request.params.keys()).toEqual(['facultyId']);
    changed.flush({ detail: 'Failed' }, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Could not load the student overview.');
    http.verify();
  });

  it('shows assigned teachers and labels the offering period from the backend', () => {
    const fixture = TestBed.createComponent(TeacherOverview);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    http.expectOne('/api/Teachers/overview').flush({
      scope: {},
      totals: { teacherCount: 3, activeTeacherCount: 2, assignedTeacherCount: 1 },
      breakdown: [{ departmentId: 3, departmentName: 'Physics', teacherCount: 3, offeringCount: 5 }],
      offeringPeriod: 'allAcademicPeriods',
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('All academic periods');
    expect(fixture.nativeElement.querySelector('app-stat-card:last-child dd')?.textContent?.trim()).toBe('1');
    expect(fixture.nativeElement.querySelector('app-section-card:last-child app-metric-bars')?.textContent).toContain('Physics');
    http.verify();
  });
});
