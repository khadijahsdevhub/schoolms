import { HttpClient, HttpParams } from '@angular/common/http';
import { EMPTY, expand, map, timeout, toArray } from 'rxjs';

export function readPagedList<T>(
  http: HttpClient,
  url: string,
  collection: string,
  params: Record<string, string> | HttpParams = {},
) {
  const load = (page: number) =>
    http.get<{ page: number; totalPages: number } & Record<string, T[]>>(url, {
      params: params instanceof HttpParams
        ? params.set('page', page).set('pageSize', 100)
        : { ...params, page, pageSize: 100 },
    }).pipe(
      timeout(15000),
      map(response => {
        if (response?.page !== page || !Number.isInteger(response.totalPages) ||
            response.totalPages < 0 || !Array.isArray(response[collection])) {
          throw new Error('Unexpected paginated response for ' + collection);
        }
        return { page, totalPages: response.totalPages, rows: response[collection] };
      }),
    );

  return load(1).pipe(
    expand(response => response.page < response.totalPages ? load(response.page + 1) : EMPTY),
    toArray(),
    map(pages => pages.flatMap(page => page.rows)),
  );
}
