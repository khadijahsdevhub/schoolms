import { Component, computed, input, output, signal } from '@angular/core';

@Component({
  selector: 'app-searchable-select',
  imports: [],
  templateUrl: './searchable-select.html',
  styleUrl: './searchable-select.scss',
})
export class SearchableSelect {
  private static nextId = 0;
  protected readonly menuId = 'searchable-select-' + SearchableSelect.nextId++;
  readonly label = input.required<string>();
  readonly placeholder = input.required<string>();
  readonly searchPlaceholder = input('Search options');
  readonly options = input.required<readonly { id: number; label: string; searchText?: string }[]>();
  readonly selectedId = input(0);
  readonly disabled = input(false);
  readonly selectionChange = output<number>();
  protected readonly search = signal('');
  protected readonly selected = computed(() => this.options().find(option => option.id === this.selectedId()));
  protected readonly matches = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.options().filter(option => `${option.label} ${option.searchText ?? ''}`.toLowerCase().includes(term));
  });

  protected select(id: number, menu: HTMLElement, trigger: HTMLButtonElement): void {
    this.selectionChange.emit(id);
    menu.hidePopover?.();
    trigger.focus();
  }
}
