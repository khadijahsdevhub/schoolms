import { Component, input } from '@angular/core';
import { Params, RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-route-tabs',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './route-tabs.html',
  styleUrl: './route-tabs.scss',
})
export class RouteTabs {
  readonly variant = input<'underline' | 'buttons'>('underline');
  readonly ignoreQueryParams = input(false);
  protected readonly pathMatch = { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' } as const;
  readonly items = input.required<readonly { label: string; link: string; queryParams?: Params }[]>();
}
