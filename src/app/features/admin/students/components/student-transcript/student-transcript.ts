import { DecimalPipe, DOCUMENT } from '@angular/common';
import { Component, computed, Inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { DataTable, TableColumn } from '../../../../../shared/components/data-table/data-table';
import { EmptyState } from '../../../../../shared/components/empty-state/empty-state';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StudentTranscriptService, TranscriptCourse } from '../../services/student-transcript.service';

type TranscriptRow = TranscriptCourse & { rowIndex: number };

@Component({
  selector: 'app-student-transcript',
  imports: [Alert, DataTable, DecimalPipe, EmptyState, LoadingState, SectionCard],
  templateUrl: './student-transcript.html',
  styleUrl: './student-transcript.scss',
})
export class StudentTranscript {
  readonly studentId = input.required<number>();
  readonly programmeLabel = input<string>();
  protected readonly result;
  protected readonly full = signal(false);
  protected readonly semesterId = signal(0);
  protected readonly visibleTerms = computed(() => {
    const terms = this.result()?.semesters ?? [];
    const selected = this.full() ? terms : terms.filter(term => term.semesterId === this.selectedSemester());
    return selected.map(term => ({ ...term, rows: term.courses.map((course, rowIndex) => ({ ...course, rowIndex })) }));
  });
  protected readonly selectedSemester = computed(() => this.semesterId() || this.result()?.semesters.at(-1)?.semesterId);
  protected readonly rowKey = (row: TranscriptRow) => row.rowIndex;
  protected readonly columns: readonly TableColumn<TranscriptRow>[] = [
    { key: 'courseCode', label: 'Code' }, { key: 'courseName', label: 'Course', rowHeader: true },
    { key: 'creditUnits', label: 'Credit units' }, { key: 'score', label: 'Score (%)' },
    { key: 'grade', label: 'Grade' }, { key: 'gradePoint', label: 'Grade point' },
  ];

  constructor(service: StudentTranscriptService, @Inject(DOCUMENT) private readonly document: Document) {
    this.result = toSignal(toObservable(this.studentId).pipe(switchMap(id => {
      this.semesterId.set(0);
      this.full.set(false);
      return service.get(id).pipe(catchError(() => of(null)), startWith(undefined));
    })));
  }

  protected print(): void {
    this.document.defaultView?.print();
  }
}
