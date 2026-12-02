import { Component, TemplateRef, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, distinctUntilChanged, map, of, startWith, Subject, switchMap, tap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableColumn, TableCellContext } from '../../../../../shared/components/data-table/data-table';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../../shared/components/pagination/pagination';
import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { CourseOffering, CourseOfferingService } from '../../../course-offerings/services/course-offering.service';
import { DepartmentService } from '../../../departments/services/department.service';
import { CourseCurriculumPlacement, curriculumPeriod, curriculumSemester } from '../../../programmes/models/curriculum.model';
import { programmeTitle } from '../../../programmes/programme-title';
import { ProgrammeService } from '../../../programmes/services/programme.service';
import { CourseEditor } from '../../components/course-editor/course-editor';
import { CourseService } from '../../services/course.service';

type PlacementPreview = CourseCurriculumPlacement & {
  title: string;
  period: string;
  semester: string;
};

@Component({
  selector: 'app-course-details',
  imports: [Alert, CourseEditor, DataTable, LoadingState, PageHeader, Pagination, RouterLink, RouteTabs, SectionCard, StatusBadge],
  templateUrl: './course-details.html',
  styleUrl: './course-details.scss',
})
export class CourseDetails {
  protected readonly result;
  protected readonly placementsView;
  protected readonly offeringsView;
  protected readonly offeringPage;
  protected readonly recentOfferings;
  protected readonly offeringKey = (row: CourseOffering) => row.id;
  protected readonly placementKey = (row: PlacementPreview) => row.assignmentId;
  protected readonly offeringColumns: readonly TableColumn<CourseOffering>[] = [
    { key: 'academicSessionName', label: 'Academic session', rowHeader: true, link: row => '/admin/course-offerings/' + row.id },
    { key: 'semesterName', label: 'Semester' },
    { key: 'teacherName', label: 'Instructor', link: row => row.teacherId > 0 ? '/admin/teachers/' + row.teacherId : '' },
    { key: 'activeEnrollmentCount', label: 'Active enrollments' },
  ];

  protected placementColumns(template: TemplateRef<TableCellContext<PlacementPreview>>): readonly TableColumn<PlacementPreview>[] {
    return [
      { key: 'title', label: 'Programme', rowHeader: true, template },
      { key: 'period', label: 'Level / year' },
      { key: 'semester', label: 'Semester' },
      { key: 'classification', label: 'Type' },
    ];
  }
  protected readonly editOpener = signal<HTMLElement | undefined>(undefined);
  private readonly departmentRequests = new Subject<void>();
  protected readonly departments;
  private readonly reload = new Subject<void>();

  protected openEditor(opener: HTMLElement): void {
    this.editOpener.set(opener);
    this.departmentRequests.next();
  }

  protected onSaved(): void {
    this.editOpener.set(undefined);
    this.reload.next();
  }

  protected views(id: number) {
    const link = '/admin/courses/' + id;
    return [
      { label: 'Overview', link },
      { label: 'Programme placements', link, queryParams: { view: 'placements' } },
      { label: 'Offerings', link, queryParams: { view: 'offerings' } },
    ];
  }



  protected changeOfferingPage(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route, queryParams: { page: page > 1 ? page : null }, queryParamsHandling: 'merge',
    });
  }

  constructor(private readonly route: ActivatedRoute, private readonly router: Router, courses: CourseService,
    programmes: ProgrammeService, departments: DepartmentService, offerings: CourseOfferingService) {
    this.departments = toSignal(this.departmentRequests.pipe(
      switchMap(() => departments.list().pipe(catchError(() => of(null)), startWith(undefined))),
    ));
    this.placementsView = toSignal(route.queryParamMap.pipe(map(params => params.get('view') === 'placements')));
    this.offeringsView = toSignal(route.queryParamMap.pipe(map(params => params.get('view') === 'offerings')));
    this.offeringPage = toSignal(combineLatest([route.paramMap, route.queryParamMap]).pipe(
      switchMap(([params, query]) => {
        const courseId = Number(params.get('id'));
        const page = Number(query.get('page'));
        if (query.get('view') !== 'offerings' || !Number.isInteger(courseId) || courseId < 1 || courseId > 2147483647) return of(undefined);
        return offerings.page({
          courseId, page: Number.isInteger(page) && page > 0 && page <= 2147483647 ? page : 1,
          pageSize: 10, sortBy: 'semesterStartDate', sortDescending: true,
        }).pipe(catchError(() => of(null)), startWith(undefined));
      }),
    ));
    this.recentOfferings = toSignal(route.paramMap.pipe(
      map(params => Number(params.get('id'))),
      distinctUntilChanged(),
      switchMap(id => Number.isInteger(id) && id > 0 && id <= 2147483647
        ? offerings.recentForCourse(id).pipe(catchError(() => of(null)), startWith(undefined))
        : of(null)),
    ));
    this.result = toSignal(route.paramMap.pipe(
      map(params => Number(params.get('id'))),
      distinctUntilChanged(),
      tap(() => this.editOpener.set(undefined)),
      switchMap(id => {
        if (!Number.isInteger(id) || id < 1 || id > 2147483647) return of('not-found' as const);
        return this.reload.pipe(
          startWith(undefined),
          switchMap(() => courses.getById(id).pipe(
            switchMap(course => courses.curriculumPlacements(id).pipe(
              catchError(() => of(null)),
              map(placements => ({ course, placements })),
            )),
            switchMap(({ course, placements }) => {
              const names = placements?.placements.length
                ? programmes.overviewProgrammeNames([course.departmentId]).pipe(
                  map(items => new Map(items.map(item => [item.id, programmeTitle(item)]))),
                  catchError(() => of(new Map<number, string>())),
                )
                : of(new Map<number, string>());
              return names.pipe(map(titles => ({
                course,
                placements: placements?.placements.map(item => ({
                  ...item, title: titles.get(item.programmeId) ?? item.programmeName,
                  period: curriculumPeriod(item),
                  semester: curriculumSemester(item.semesterPosition),
                })) ?? null,
              })));
            }),
            catchError(error => of(error.status === 404 ? 'not-found' as const : 'error' as const)),
          )),
          startWith(undefined),
        );
      }),
    ));
  }
}
