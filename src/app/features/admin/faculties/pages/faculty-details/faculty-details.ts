import { Component, DestroyRef, computed, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, finalize, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { Faculty, FacultyDepartment, FacultyDetailsResponse, FacultyFields } from '../../models/faculty.model';
import { FacultyService } from '../../services/faculty.service';

import { FacultyForm } from '../../components/faculty-form/faculty-form';
import { FormDrawer } from '../../../../../shared/components/form-drawer/form-drawer';
import { Toast } from '../../../../../shared/components/toast/toast';
import { StatCard } from '../../../../../shared/components/stat-card/stat-card';


import { ActivityTimeline } from '../../../../../shared/components/activity-timeline/activity-timeline';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';

import { MetricBars } from '../../../../../shared/components/metric-bars/metric-bars';

@Component({
  selector: 'app-faculty-details',
  imports: [RouterLink, Alert, DataTable, LoadingState, PageHeader, SectionCard, FacultyForm, FormDrawer, Toast, StatCard, ActivityTimeline, StatusBadge, MetricBars],
  templateUrl: './faculty-details.html',
  styleUrl: './faculty-details.scss',
})
export class FacultyDetails {
  protected readonly relatedInformation = [
    { title: 'Campus directory', description: 'Faculty details and associated departments are maintained in the directory.' },
    { title: 'Activity history', description: 'Activity history will appear here when record events are available.' },
  ];
  private readonly loadedRecord;
  private readonly updatedRecord = signal<Faculty | null>(null);
  protected readonly record = computed(() => {
    const record = this.loadedRecord();
    const updated = this.updatedRecord();
    return typeof record === 'object' && updated?.id === record.id ? { ...record, name: updated.name, code: updated.code } : record;
  });
  protected readonly editing = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');
  protected readonly notice = signal('');

  protected readonly departmentColumns: readonly TableColumn<FacultyDepartment>[] = [
    { key: 'name', label: 'Name', rowHeader: true, link: department => '/admin/departments/' + department.id },
    { key: 'code', label: 'Code' },
    { key: 'programmeCount', label: 'Programmes' },
    { key: 'studentCount', label: 'Students' },
    { key: 'teacherCount', label: 'Instructors' },
  ];
  protected readonly departmentKey = (department: FacultyDepartment) => department.id;

  constructor(
    route: ActivatedRoute,
    private readonly faculties: FacultyService,
    private readonly destroyRef: DestroyRef,
  ) {
    this.loadedRecord = toSignal(
      route.paramMap.pipe(
        switchMap((params) => {
          this.updatedRecord.set(null);
          this.editing.set(false);
          this.notice.set('');
          const id = Number(params.get('id'));
          if (!Number.isInteger(id) || id < 1 || id > 2147483647) return of('not-found' as const);
          return this.faculties.getById(id).pipe(
            catchError((error) =>
              of(error.status === 404 ? ('not-found' as const) : ('error' as const)),
            ),
            startWith(undefined),
          );
        }),
      ),
    );
  }

  protected readonly studentBreakdown = computed(() => this.departmentBreakdown('studentCount'));
  protected readonly instructorBreakdown = computed(() => this.departmentBreakdown('teacherCount'));

  private departmentBreakdown(metric: 'studentCount' | 'teacherCount') {
    const faculty = this.record();
    if (!this.isFaculty(faculty)) return [];
    return faculty.departments?.map(department => ({
      label: department.name, value: department[metric],
    })) ?? [];
  }

  protected save(id: number, fields: FacultyFields): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.saveError.set('');
    this.faculties.update(id, fields).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: faculty => {
        this.updatedRecord.set(faculty);
        this.editing.set(false);
        this.notice.set('Faculty updated.');
      },
      error: error => this.saveError.set(error.status === 409
        ? 'A faculty with this code already exists.'
        : 'Could not save the faculty. Try again.'),
    });
  }

  protected isFaculty(value: FacultyDetailsResponse | string | undefined): value is FacultyDetailsResponse {
    return typeof value === 'object';
  }
}
