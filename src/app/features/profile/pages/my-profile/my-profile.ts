import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { UserRole } from '../../../../core/auth/user-role';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { SectionCard } from '../../../../shared/components/section-card/section-card';

@Component({
  selector: 'app-my-profile',
  imports: [PageHeader, RouterLink, SectionCard],
  templateUrl: './my-profile.html',
  styleUrl: './my-profile.scss',
})
export class MyProfile {
  protected readonly roleLabels: Record<string, string> = {
    [UserRole.SchoolAdmin]: 'School Administrator',
    [UserRole.Teacher]: 'Teacher',
    [UserRole.Student]: 'Student',
  };
  protected readonly initials = computed(() => {
    const user = this.auth.currentUser();
    const initials = [user?.firstName, user?.lastName].map(name => name?.trim().charAt(0) ?? '').join('');
    return (initials || user?.username?.trim().charAt(0) || 'U').toUpperCase();
  });

  constructor(protected readonly auth: AuthService) {}
}
