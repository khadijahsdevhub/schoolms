import { Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, of, startWith, switchMap } from 'rxjs';

import { Alert } from '../../../../../shared/components/alert/alert';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { studentName } from '../../models/student.model';
import { StudentService } from '../../services/student.service';

@Component({
  selector: 'app-student-details',
  imports: [Alert, LoadingState, PageHeader, RouterLink, SectionCard],
  templateUrl: './student-details.html',
  styleUrl: './student-details.scss',
})
export class StudentDetails {
  protected readonly nameFor = studentName;
  protected readonly result;

  constructor(route: ActivatedRoute, students: StudentService) {
    this.result = toSignal(route.paramMap.pipe(switchMap(params => {
      const id = Number(params.get('id'));
      if (!Number.isInteger(id) || id < 1 || id > 2147483647) return of('not-found' as const);
      return students.getById(id).pipe(
        catchError(error => of(error.status === 404 ? 'not-found' as const : 'error' as const)),
        startWith(undefined),
      );
    })));
  }
}
