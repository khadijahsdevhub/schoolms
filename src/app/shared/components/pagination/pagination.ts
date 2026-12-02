import { Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  templateUrl: './pagination.html',
  styleUrl: './pagination.scss',
})
export class Pagination {
  readonly page = input.required<number>();
  readonly total = input.required<number>();
  readonly totalPages = input<number>();
  readonly pageSize = input.required<number>();
  readonly pageSizes = input<readonly number[]>([]);
  readonly disabled = input(false);
  readonly label = input('Pagination');
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  protected readonly lastPage = computed(() =>
    Math.max(1, this.totalPages() ?? Math.ceil(this.total() / this.pageSize())),
  );
  protected readonly firstRecord = computed(() =>
    this.total() ? (this.page() - 1) * this.pageSize() + 1 : 0,
  );
  protected readonly lastRecord = computed(() =>
    Math.min(this.page() * this.pageSize(), this.total()),
  );
}
