
import { Injectable } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { Observable, map } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { UserRole } from '../auth/user-role';

@Injectable({
  providedIn: 'root'
})
export class AccessControlService {

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router
  ) {}

  canAccess(
    allowedRoles: UserRole[]
  ): Observable<boolean | UrlTree> {

    return this.authService.restoreSession().pipe(
      map(user => {
        if (!user) {
          return this.router.createUrlTree(['/login']);
        }

        if (
          user.role &&
          allowedRoles.includes(user.role as UserRole)
        ) {
          return true;
        }

        const dashboard =
          this.authService.getDashboardRoute(user.role);

        return this.router.parseUrl(
          dashboard ?? '/login'
        );
      })
    );
  }
}
