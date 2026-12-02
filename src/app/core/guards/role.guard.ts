
import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';

import { AccessControlService } from './access-control.service';
import { UserRole } from '../auth/user-role';

export function roleGuard(
  allowedRoles: UserRole[]
): CanActivateFn {
  return () =>
    inject(AccessControlService).canAccess(allowedRoles);
}
