export type PortalType = 'admin' | 'teacher' | 'student';

export interface SidebarNavItem {
  activePath?: string;
  label: string;
  route: string;
  icon: string;
  enabled: boolean;
}

export interface SidebarNavGroup {
  title: string;
  items: SidebarNavItem[];
}

export const portalNavigation: Record<PortalType, SidebarNavGroup[]> = {
  admin: [
    {
      title: 'Overview',
      items: [
        {
          label: 'Dashboard',
          route: '/admin',
          icon: 'fa-solid fa-gauge-high',
          enabled: true,
        },
      ],
    },
    {
      title: 'Academics',
      items: [
        {
          label: 'Faculties',
          route: '/admin/faculties/overview',
          activePath: '/admin/faculties',
          icon: 'fa-solid fa-building-columns',
          enabled: true,
        },
        {
          label: 'Departments',
          route: '/admin/departments/overview',
          activePath: '/admin/departments',
          icon: 'fa-solid fa-sitemap',
          enabled: true,
        },
        {
          label: 'Programmes',
          route: '/admin/programmes/overview',
          activePath: '/admin/programmes',
          icon: 'fa-solid fa-graduation-cap',
          enabled: true,
        },
        {
          label: 'Courses',
          route: '/admin/courses/overview',
          activePath: '/admin/courses',
          icon: 'fa-solid fa-book',
          enabled: true,
        },
        {
          label: 'Academic Sessions',
          route: '/admin/academic-sessions',
          activePath: '/admin/academic-sessions',
          icon: 'fa-solid fa-calendar-days',
          enabled: true,
        },
        {
          label: 'Semesters',
          route: '/admin/semesters',
          activePath: '/admin/semesters',
          icon: 'fa-solid fa-calendar-week',
          enabled: true,
        },
        {
          label: 'Course Offerings',
          route: '/admin/course-offerings',
          activePath: '/admin/course-offerings',
          icon: 'fa-solid fa-chalkboard-user',
          enabled: true,
        },
      ],
    },
    {
      title: 'People',
      items: [
        {
          label: 'Students',
          route: '/admin/students/overview',
          activePath: '/admin/students',
          icon: 'fa-solid fa-users',
          enabled: true,
        },
        {
          label: 'Teachers',
          route: '/admin/teachers/overview',
          activePath: '/admin/teachers',
          icon: 'fa-solid fa-person-chalkboard',
          enabled: true,
        },
        {
          label: 'Teacher Invitations',
          route: '/admin/teacher-invitations',
          icon: 'fa-solid fa-envelope-open-text',
          enabled: true,
        },
      ],
    },
    {
      title: 'Operations',
      items: [
        {
          label: 'Enrollments',
          route: '/admin/enrollments/overview',
          activePath: '/admin/enrollments',
          icon: 'fa-solid fa-list-check',
          enabled: true,
        },
        {
          label: 'Class Sessions',
          route: '/admin/class-sessions',
          activePath: '/admin/class-sessions',
          icon: 'fa-solid fa-calendar-days',
          enabled: true,
        },
        {
          label: 'Attendance',
          route: '/admin/attendance',
          activePath: '/admin/attendance',
          icon: 'fa-solid fa-clipboard-user',
          enabled: true,
        },
        {
          label: 'Results',
          route: '/admin/results',
          icon: 'fa-solid fa-square-poll-vertical',
          enabled: false,
        },
        {
          label: 'Transcripts',
          route: '/admin/transcripts',
          icon: 'fa-solid fa-file-lines',
          enabled: false,
        },
        {
          label: 'Academic Progress',
          route: '/admin/academic-progress',
          icon: 'fa-solid fa-chart-line',
          enabled: false,
        },
        {
          label: 'Reports',
          route: '/admin/reports',
          icon: 'fa-solid fa-chart-column',
          enabled: false,
        },
      ],
    },
    {
      title: 'Accounts',
      items: [
        {
          label: 'My Profile',
          route: '/admin/profile',
          icon: 'fa-solid fa-user',
          enabled: true,
        },
        {
          label: 'Settings',
          route: '/admin/settings',
          icon: 'fa-solid fa-gear',
          enabled: true,
        },
      ],
    },
  ],

  teacher: [
    {
      title: 'Overview',
      items: [
        {
          label: 'Dashboard',
          route: '/teacher',
          icon: 'fa-solid fa-gauge-high',
          enabled: true,
        },
      ],
    },
    {
      title: 'Teaching',
      items: [
        {
          label: 'Assigned Courses',
          route: '/teacher/assigned-courses',
          icon: 'fa-solid fa-book-open',
          enabled: false,
        },
        {
          label: 'Class Sessions',
          route: '/teacher/class-sessions',
          icon: 'fa-solid fa-calendar-days',
          enabled: false,
        },
        {
          label: 'Attendance',
          route: '/teacher/attendance',
          icon: 'fa-solid fa-clipboard-user',
          enabled: false,
        },
      ],
    },
    {
      title: 'Account',
      items: [
        {
          label: 'My Profile',
          route: '/teacher/profile',
          icon: 'fa-solid fa-user',
          enabled: true,
        },
        {
          label: 'Settings',
          route: '/teacher/settings',
          icon: 'fa-solid fa-gear',
          enabled: true,
        },
      ],
    },
  ],

  student: [
    {
      title: 'Overview',
      items: [
        {
          label: 'Dashboard',
          route: '/student',
          icon: 'fa-solid fa-gauge-high',
          enabled: true,
        },
      ],
    },
    {
      title: 'Academics',
      items: [
        {
          label: 'Available Courses',
          route: '/student/available-courses',
          icon: 'fa-solid fa-book-open',
          enabled: false,
        },
        {
          label: 'My Enrollments',
          route: '/student/enrollments',
          icon: 'fa-solid fa-list-check',
          enabled: false,
        },
        {
          label: 'My Results',
          route: '/student/results',
          icon: 'fa-solid fa-square-poll-vertical',
          enabled: false,
        },
        {
          label: 'My Transcript',
          route: '/student/transcript',
          icon: 'fa-solid fa-file-lines',
          enabled: false,
        },
        {
          label: 'Academic Progress',
          route: '/student/academic-progress',
          icon: 'fa-solid fa-chart-line',
          enabled: false,
        },
      ],
    },
    {
      title: 'Account',
      items: [
        {
          label: 'My Profile',
          route: '/student/profile',
          icon: 'fa-solid fa-user',
          enabled: true,
        },
        {
          label: 'Settings',
          route: '/student/settings',
          icon: 'fa-solid fa-gear',
          enabled: true,
        },
      ],
    },
  ],
};
