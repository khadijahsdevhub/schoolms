import { Component, output, input } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { SidebarNavGroup, SidebarNavItem } from '../../config/portal-navigation.config';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  private readonly navigation;

  constructor(private readonly router: Router) {
    this.navigation = toSignal(router.events.pipe(filter(event => event instanceof NavigationEnd)));
  }

  protected active(item: SidebarNavItem): boolean {
    this.navigation();
    return this.router.isActive(item.activePath ?? item.route, {
      paths: item.activePath ? 'subset' : 'exact',
      queryParams: 'ignored',
      matrixParams: 'ignored',
      fragment: 'ignored',
    });
  }
  readonly portalName = input.required<string>();

  readonly navigationGroups = input.required<SidebarNavGroup[]>();

  readonly collapsed = input(false);

  readonly showCollapseButton = input(false);

  readonly collapseClicked = output<void>();

  readonly navigationSelected = output<void>();
}
