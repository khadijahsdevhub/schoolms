import { Component, computed, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap, timer } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { Department } from '../../../departments/models/department.model';
import {
  CurriculumPlacement, curriculumPeriod, curriculumSemester, sameCurriculumSlot,
} from '../../../programmes/models/curriculum.model';
import { Programme } from '../../../programmes/models/programme.model';
import { programmeTitle } from '../../../programmes/programme-title';
import { ProgrammeService } from '../../../programmes/services/programme.service';

@Component({
  selector: 'app-course-programme-context',
  imports: [Alert, DataTable, LoadingState, RouterLink, SectionCard],
  templateUrl: './course-programme-context.html',
  styleUrl: './course-programme-context.scss',
})
export class CourseProgrammeContext {
  readonly departments = input.required<readonly Department[]>();
  protected readonly programme = signal<Programme | undefined>(undefined);
  protected readonly programmeId = computed(() => this.programme()?.id);
  protected readonly programmeSearch = signal('');
  private readonly programmeQuery = computed(() => this.programmeSearch().trim());
  private readonly searchRevision = signal(0);
  protected readonly search = signal('');
  protected readonly slotIndex = signal(0);
  protected readonly programmes;
  protected readonly curriculum;
  protected readonly titleFor = programmeTitle;
  protected readonly periodLabel = curriculumPeriod;
  protected readonly semesterLabel = curriculumSemester;
  protected readonly department = computed(() => this.departments().find(row => row.id === this.programme()?.departmentId));
  protected readonly slots = computed(() => this.curriculum()?.validSlots ?? []);
  protected readonly rows = computed(() => {
    const slot = this.slots()[this.slotIndex()];
    const search = this.search().trim().toLowerCase();
    return slot ? (this.curriculum()?.courses ?? []).filter(row => sameCurriculumSlot(row, slot) &&
      (row.code.toLowerCase().includes(search) || row.name.toLowerCase().includes(search))) : [];
  });
  protected readonly rowKey = (row: CurriculumPlacement) => row.assignmentId;
  protected readonly columns: readonly TableColumn<CurriculumPlacement>[] = [
    { key: 'code', label: 'Code', rowHeader: true, link: row => '/admin/courses/' + row.courseId },
    { key: 'name', label: 'Course title' },
    { key: 'creditUnits', label: 'Credit units' },
    { key: 'classification', label: 'Type' },
  ];

  constructor(programmes: ProgrammeService) {
    const request = computed(() => ({ searchTerm: this.programmeQuery(), revision: this.searchRevision() }));
    this.programmes = toSignal(toObservable(request).pipe(
      switchMap(({ searchTerm }) => (searchTerm ? timer(250) : of(0)).pipe(
        switchMap(() => programmes.page({ page: 1, pageSize: 10, sortBy: 'name', sortDescending: false }, [], searchTerm)),
        map(page => page.programmes),
        catchError(() => of(null)),
        startWith(undefined),
      )),
    ));
    this.curriculum = toSignal(toObservable(this.programmeId).pipe(switchMap(id => id === undefined ? of(undefined) :
      programmes.curriculum(id).pipe(catchError(() => of(null)), startWith(undefined)))));
  }

  protected retrySearch(): void { this.searchRevision.update(value => value + 1); }

  protected selectProgramme(programme: Programme, menu: HTMLElement, trigger: HTMLElement): void {
    this.slotIndex.set(0);
    this.search.set('');
    this.programme.set(programme);
    menu.hidePopover?.();
    trigger.focus();
  }
}
