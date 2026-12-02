import { Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { Alert } from '../../../../../shared/components/alert/alert';
import { LoadingState } from '../../../../../shared/components/loading-state/loading-state';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';
import { StatusBadge } from '../../../../../shared/components/status-badge/status-badge';
import { TeacherService } from '../../services/teacher.service';

@Component({
  selector: 'app-teacher-details',
  imports: [Alert, LoadingState, PageHeader, RouterLink, SectionCard, StatusBadge],
  templateUrl: './teacher-details.html',
  styleUrl: './teacher-details.scss',
})
export class TeacherDetails {
  protected readonly result;

  constructor(route: ActivatedRoute, teachers: TeacherService) {
    this.result = toSignal(
      route.paramMap.pipe(
        map((params) => Number(params.get('id'))),
        distinctUntilChanged(),
        switchMap((id) =>
          Number.isInteger(id) && id > 0 && id <= 2147483647
            ? teachers.getById(id).pipe(
                catchError((error) =>
                  of(error.status === 404 ? ('not-found' as const) : ('error' as const)),
                ),
                startWith(undefined),
              )
            : of('not-found' as const),
        ),
      ),
    );
  }
}
