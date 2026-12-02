import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-filter-bar',
  templateUrl: './filter-bar.html',
  styleUrl: './filter-bar.scss',
})
export class FilterBar {
  readonly search = input('');
  readonly searchLabel = input('Search');
  readonly placeholder = input('');
  readonly hasFilters = input(false);
  readonly disabled = input(false);
  readonly searchChange = output<string>();
  readonly cleared = output<void>();
}
