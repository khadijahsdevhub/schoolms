import { Component, computed, input, output, signal, TemplateRef, viewChild } from '@angular/core';

@Component({
  selector: 'app-checkbox-multi-select',
  templateUrl: './checkbox-multi-select.html',
  styleUrl: './checkbox-multi-select.scss',
})
export class CheckboxMultiSelect {
  readonly chipRow = viewChild<TemplateRef<unknown>>('chipRow');
  readonly entity = input('faculty');
  readonly entities = input('faculties');
  readonly label = input.required<string>();
  readonly options = input.required<readonly { id: number; name: string }[]>();
  protected readonly search = signal('');
  protected readonly matches = computed(() => {
    const search = this.search().trim().toLowerCase();
    return this.options().filter(option => option.name.toLowerCase().includes(search));
  });
  readonly selectedIds = input.required<readonly number[]>();
  readonly confirmedOptions = input<readonly { id: number; name: string }[]>();
  protected readonly chips = computed(() => this.selectedIds().map(id => ({
    id,
    name: this.confirmedOptions()?.find(option => option.id === id)?.name ??
      this.options().find(option => option.id === id)?.name ?? `#${id}`,
  })));
  protected readonly summary = computed(() => {
    const count = this.selectedIds().length;
    return count === 0 ? `All ${this.entities()}` : `${count} ${count === 1 ? this.entity() : this.entities()} selected`;
  });
  readonly loading = input(false);
  readonly loadFailed = input(false);
  readonly selectionChange = output<readonly number[]>();

  protected toggle(id: number, checked: boolean): void {
    const selected = this.selectedIds();
    this.selectionChange.emit(checked
      ? [...new Set([...selected, id])]
      : selected.filter(selectedId => selectedId !== id));
  }
}
