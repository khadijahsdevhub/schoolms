
import { Routes } from '@angular/router';

import { roleGuard } from './core/guards/role.guard';
import { UserRole } from './core/auth/user-role';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'login'
  },
  {
    path: 'login',
    title: 'Login | CampusFlow',
    loadComponent: () =>
      import('./features/auth/pages/login/login')
        .then(m => m.Login)
  },
  {
    path: 'admin',
    title: 'Admin Dashboard | CampusFlow',
    canActivate: [
      roleGuard([UserRole.SchoolAdmin])
    ],
    data: {
      portal: 'admin'
    },
    loadComponent: () =>
      import('./shared/layouts/portal-layout/portal-layout')
        .then(m => m.PortalLayout),
    loadChildren: () => import('./features/admin/admin.routes').then(m => m.ADMIN_ROUTES)
  },
  {
    path: 'teacher',
    title: 'Teacher Dashboard | CampusFlow',
    canActivate: [
      roleGuard([UserRole.Teacher])
    ],
    data: {
      portal: 'teacher'
    },
    loadComponent: () =>
      import('./shared/layouts/portal-layout/portal-layout')
        .then(m => m.PortalLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Teacher Dashboard | CampusFlow',
        loadComponent: () =>
          import('./features/teacher/dashboard/dashboard')
            .then(m => m.TeacherDashboard)
      }
    ]
  },
  {
    path: 'student',
    title: 'Student Dashboard | CampusFlow',
    canActivate: [
      roleGuard([UserRole.Student])
    ],
    data: {
      portal: 'student'
    },
    loadComponent: () =>
      import('./shared/layouts/portal-layout/portal-layout')
        .then(m => m.PortalLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Student Dashboard | CampusFlow',
        loadComponent: () =>
          import('./features/student/dashboard/dashboard')
            .then(m => m.StudentDashboard)
      }
    ]
  }
];
