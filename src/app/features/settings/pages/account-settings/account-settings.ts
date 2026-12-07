import { Component } from '@angular/core';
import { ThemeService } from '../../../../core/services/theme.service';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { SectionCard } from '../../../../shared/components/section-card/section-card';

@Component({
  selector: 'app-account-settings',
  imports: [PageHeader, SectionCard],
  templateUrl: './account-settings.html',
  styleUrl: './account-settings.scss',
})
export class AccountSettings {
  protected readonly options = [
    { value: 'light', label: 'Light', icon: 'fa-solid fa-sun' },
    { value: 'dark', label: 'Dark', icon: 'fa-solid fa-moon' },
  ] as const;

  constructor(protected readonly appearance: ThemeService) {}
}
