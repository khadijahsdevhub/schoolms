import { Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, startWith, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import {
  CurriculumPlacement, CurriculumSlot, curriculumPeriod, curriculumSemester, sameCurriculumSlot,
} from '../../../programmes/models/curriculum.model';
import { ProgrammeService } from '../../../programmes/services/programme.service';

@Component({
  selector: 'app-department-programme-curriculum',
  imports: [Alert, DataTable, LoadingState],
  templateUrl: './department-programme-curriculum.html',
  styleUrl: './department-programme-curriculum.scss',
})
export class DepartmentProgrammeCurriculum {
  readonly programmeId = input.required<number>();
  protected readonly result;
  protected readonly semesterLabel = curriculumSemester;
  protected readonly levels = computed(() => {
    const result = this.result();
    const periods = new Map<string, { slot: CurriculumSlot; courses: CurriculumPlacement[] }[]>();
    for (const slot of result?.validSlots ?? []) {
      const label = curriculumPeriod(slot);
      const group = periods.get(label) ?? [];
      group.push({ slot, courses: result?.courses.filter(row => sameCurriculumSlot(row, slot)) ?? [] });
      periods.set(label, group);
    }
    return Array.from(periods, ([label, semesters]) => ({ label, semesters }));
  });
  protected readonly rowKey = (row: CurriculumPlacement) => row.assignmentId;
  protected readonly columns: readonly TableColumn<CurriculumPlacement>[] = [
    { key: 'code', label: 'Course code', rowHeader: true, link: row => '/admin/courses/' + row.courseId },
    { key: 'name', label: 'Course title' },
    { key: 'creditUnits', label: 'Credit units' },
    { key: 'classification', label: 'Type' },
  ];

  constructor(programmes: ProgrammeService) {
    this.result = toSignal(toObservable(this.programmeId).pipe(
      switchMap(id => programmes.curriculum(id).pipe(catchError(() => of(null)), startWith(undefined))),
    ));
  }
}
