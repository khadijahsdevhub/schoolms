import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { PageHeader } from '../../../../../shared/components/page-header/page-header';
import { SectionCard } from '../../../../../shared/components/section-card/section-card';

import { RouteTabs } from '../../../../../shared/components/route-tabs/route-tabs';
import { departmentViews } from '../../department-views';

@Component({
  selector: 'app-department-coming-soon',
  imports: [PageHeader, SectionCard, RouteTabs],
  templateUrl: './department-coming-soon.html',
  styleUrl: './department-coming-soon.scss',
})
export class DepartmentComingSoon {
  protected readonly views = departmentViews;
  protected readonly showViews: boolean;
  protected readonly heading: string;

  constructor(route: ActivatedRoute) {
    this.showViews = route.snapshot.data['showViews'] === true;
    this.heading = route.snapshot.data['heading'];
  }
}
