import { HttpErrorResponse, HttpParams } from '@angular/common/http';
import { computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, Observable, catchError, map, of, startWith, switchMap } from 'rxjs';
import { OverviewRow, OverviewScope } from './overview.model';

export function overviewParams(ids: readonly number[]): HttpParams {
  const unique = [...new Set(ids)];
  if (unique.length === 1) return new HttpParams().set('facultyId', unique[0]);
  return new HttpParams({ fromObject: unique.length ? { facultyIds: unique } : {} });
}

type OverviewState<T> =
  | { status: 'loading' }
  | { status: 'ready'; response: T }
  | { status: 'error'; missingFaculty: boolean };

export function createOverviewRequest<T extends { scope: OverviewScope }>(
  overview: 'faculties' | 'departments', load: (ids: readonly number[]) => Observable<T>,
) {
  const key = 'schoolms_overview_' + overview;
  const selection = new BehaviorSubject<readonly number[]>(restoreSelection(key));
  const requestedIds = toSignal(selection, { requireSync: true });
  const state = toSignal(selection.pipe(switchMap(ids => load(ids).pipe(
    map((response): OverviewState<T> => {
      saveSelection(key, response.scope.faculties.map(faculty => faculty.id));
      return { status: 'ready', response };
    }),
    catchError((error: unknown) => of<OverviewState<T>>({
      status: 'error',
      missingFaculty: error instanceof HttpErrorResponse && error.status === 404 && ids.length > 0,
    })),
    startWith<OverviewState<T>>({ status: 'loading' }),
  ))), { requireSync: true });
  const confirmedFaculties = computed(() => {
    const result = state();
    return result.status === 'ready' ? result.response.scope.faculties : undefined;
  });
  const selectedIds = computed(() => confirmedFaculties()?.map(faculty => faculty.id) ?? requestedIds());
  return {
    selectedIds,
    confirmedFaculties,
    state,
    select: (ids: readonly number[]) => {
      const unique = [...new Set(ids)];
      saveSelection(key, unique);
      selection.next(unique);
    },
    refresh: () => selection.next(selectedIds()),
  };
}

function restoreSelection(key: string): readonly number[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
    return Array.isArray(value)
      ? [...new Set(value.filter((id): id is number => Number.isInteger(id) && id > 0 && id <= 2147483647))]
      : [];
  } catch {
    return [];
  }
}

function saveSelection(key: string, ids: readonly number[]): void {
  try {
    if (ids.length) sessionStorage.setItem(key, JSON.stringify(ids));
    else sessionStorage.removeItem(key);
  } catch {
    // The selection remains usable when browser storage is unavailable.
  }
}

export function overviewBars<T extends OverviewRow>(
  rows: readonly T[], metric: 'studentCount' | 'teacherCount', labelFor: (row: T) => string,
) {
  return rows.map(row => ({ label: labelFor(row), value: row[metric] }))
    .sort((left, right) => right.value - left.value || left.label.localeCompare(right.label));
}
