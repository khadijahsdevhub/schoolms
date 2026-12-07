import { DatePipe } from '@angular/common';
import { Component, computed, signal, TemplateRef } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap, tap } from 'rxjs';
import { Alert } from '../../../../shared/components/alert/alert';
import { DataTable, TableCellContext, TableColumn } from '../../../../shared/components/data-table/data-table';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { Pagination } from '../../../../shared/components/pagination/pagination';
import { SearchableSelect } from '../../../../shared/components/searchable-select/searchable-select';
import { SectionCard } from '../../../../shared/components/section-card/section-card';
import { CourseOfferingService } from '../../../admin/course-offerings/services/course-offering.service';
import { campusTimeOffset, campusTimeToUtc, classSessionError } from '../../class-session-display';
import { ClassSessionEditor } from '../../components/class-session-editor/class-session-editor';
import { ClassSession, ClassSessionService, ClassSessionSort } from '../../services/class-session.service';

@Component({
  selector: 'app-class-session-directory',
  imports: [Alert, ClassSessionEditor, DataTable, DatePipe, PageHeader, Pagination, SearchableSelect, SectionCard],
  templateUrl: './class-session-directory.html',
  styleUrl: './class-session-directory.scss',
})
export class ClassSessionDirectory {
  protected readonly timeOffset = campusTimeOffset;
  protected readonly offeringId;
  protected readonly options;
  protected readonly result;
  protected readonly page = signal(1);
  protected readonly from = signal('');
  protected readonly through = signal('');
  protected readonly invalidRange = computed(() => !!this.from() && !!this.through() && this.from() > this.through());
  protected readonly order = signal<{ key: ClassSessionSort; descending: boolean }>({ key: 'startTime', descending: false });
  protected readonly editor = signal<HTMLElement | undefined>(undefined);
  protected readonly selected = computed(() => this.options()?.find(option => option.id === this.offeringId() && option.id > 0));
  protected readonly rowKey = (row: ClassSession) => row.id;

  constructor(sessions: ClassSessionService, offerings: CourseOfferingService, private readonly route: ActivatedRoute,
    private readonly router: Router) {
    this.offeringId = toSignal(route.queryParamMap.pipe(
      map(params => {
        const id = Number(params.get('courseOfferingId'));
        return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : 0;
      }),
      distinctUntilChanged(), tap(() => { this.editor.set(undefined); this.page.set(1); }),
    ), { initialValue: 0 });
    this.options = toSignal(offerings.lookup().pipe(
      map(rows => [{ id: 0, label: 'All offerings' }, ...rows.map(row => ({
        id: row.id, label: `${row.courseCode} · ${row.courseName} · ${row.semesterName}`,
      }))]),
      catchError(() => of(null)),
    ));
    const query = computed(() => {
      if (this.invalidRange()) return undefined;
      const from = this.from();
      const through = this.through();
      const offeringId = this.offeringId();
      const nextDay = through ? new Date(Date.parse(through) + 86400000).toISOString().slice(0, 10) : '';
      return {
        page: this.page(), pageSize: 10, sortBy: this.order().key, sortDescending: this.order().descending,
        ...(offeringId ? { courseOfferingId: offeringId } : {}),
        ...(from ? { from: campusTimeToUtc(from + 'T00:00') } : {}),
        ...(nextDay ? { to: campusTimeToUtc(nextDay + 'T00:00') } : {}),
      };
    });
    this.result = toSignal(toObservable(query).pipe(switchMap(query => query
      ? sessions.page(query).pipe(catchError(error => of(classSessionError(error, 'Could not load class sessions.'))), startWith(undefined))
      : of(undefined))));
  }

  protected columns(time: TemplateRef<TableCellContext<ClassSession>>): readonly TableColumn<ClassSession>[] {
    return [
      { key: 'topic', label: 'Topic', rowHeader: true, sortable: true, link: row => '/admin/class-sessions/' + row.id },
      { key: 'courseName', label: 'Course', sortable: true },
      { key: 'teacherName', label: 'Instructor' },
      { key: 'semesterName', label: 'Semester' },
      { key: 'startTime', label: 'Scheduled time (WAT)', sortable: true, template: time },
    ];
  }

  protected selectOffering(id: number): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { courseOfferingId: id || null } });
  }

  protected sort(key: keyof ClassSession): void {
    if (key !== 'topic' && key !== 'courseName' && key !== 'startTime') return;
    this.order.update(order => ({ key, descending: order.key === key && !order.descending }));
    this.page.set(1);
  }

  protected open(session: ClassSession): void {
    void this.router.navigate(['/admin/class-sessions', session.id]);
  }
}
