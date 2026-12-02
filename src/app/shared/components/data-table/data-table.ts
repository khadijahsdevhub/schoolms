import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { Component, TemplateRef, input, output } from '@angular/core';

import { EmptyState } from '../empty-state/empty-state';
import { LoadingState } from '../loading-state/loading-state';

export interface TableCellContext<T> {
  $implicit: T;
}

export interface TableColumn<T> {
  key: Extract<keyof T, string>;
  label: string;
  rowHeader?: boolean;
  sortable?: boolean;
  link?: (row: T) => string;
  template?: TemplateRef<TableCellContext<T>>;
}

export interface TableAction<T> {
  id: string;
  label: string;
  icon?: string;
  iconOnly?: boolean;
  danger?: boolean;
  accessibleLabel?: (row: T) => string;
  disabled?: (row: T) => boolean;
}

export interface TableActionEvent<T> {
  id: string;
  row: T;
  trigger: HTMLButtonElement;
}

@Component({
  selector: 'app-data-table',
  imports: [NgTemplateOutlet, EmptyState, LoadingState, RouterLink],
  templateUrl: './data-table.html',
  styleUrl: './data-table.scss',
})
export class DataTable<T> {
  private static nextId = 0;
  protected readonly actionMenuId = "table-actions-" + DataTable.nextId++;
  readonly desktopActionMenu = input(false);
  readonly label = input.required<string>();
  readonly columns = input.required<readonly TableColumn<T>[]>();
  readonly rows = input.required<readonly T[]>();
  readonly rowKey = input.required<(row: T) => string | number>();
  readonly actions = input<readonly TableAction<T>[]>([]);
  readonly actionsDisabled = input(false);
  readonly loading = input(false);
  readonly showEmptyHeaders = input(false);
  readonly mobileCards = input(false);
  readonly framed = input(true);
  readonly loadingLabel = input('Loading records');
  readonly emptyLabel = input('No records found');
  readonly emptyDescription = input('');
  readonly sort = input<{ key: Extract<keyof T, string>; descending: boolean }>();
  readonly sortSelected = output<Extract<keyof T, string>>();
  readonly actionSelected = output<TableActionEvent<T>>();
}
