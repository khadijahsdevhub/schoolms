
import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  {
    path: 'academic-sessions',
    data: { pageName: 'Academic Sessions' },
    title: 'Academic Sessions | CampusFlow',
    loadComponent: () => import('./academic-sessions/pages/academic-session-overview/academic-session-overview')
      .then(m => m.AcademicSessionOverview),
  },
  {
    path: 'academic-sessions/directory',
    data: { pageName: 'Academic Sessions' },
    title: 'Academic Sessions Directory | CampusFlow',
    loadComponent: () => import('./academic-sessions/pages/academic-session-directory/academic-session-directory')
      .then(m => m.AcademicSessionDirectory),
  },
  {
    path: 'academic-sessions/:id',
    data: { pageName: 'Session Details', parentCrumb: { label: 'Academic Sessions', link: '/admin/academic-sessions/directory' } },
    title: 'Academic Session Details | CampusFlow',
    loadComponent: () => import('./academic-sessions/pages/academic-session-details/academic-session-details')
      .then(m => m.AcademicSessionDetails),
  },
  {
    path: 'teachers/:id',
    data: { pageName: 'Teacher Profile' },
    title: 'Teacher Profile | CampusFlow',
    loadComponent: () => import('./teachers/pages/teacher-details/teacher-details').then(m => m.TeacherDetails),
  },
  {
    path: 'semesters',
    data: { pageName: 'Semesters' },
    title: 'Semesters | CampusFlow',
    loadComponent: () => import('./semesters/pages/semester-overview/semester-overview').then(m => m.SemesterOverview),
  },
  {
    path: 'semesters/directory',
    data: { pageName: 'Semesters' },
    title: 'Semester Directory | CampusFlow',
    loadComponent: () => import('./semesters/pages/semester-directory/semester-directory').then(m => m.SemesterDirectory),
  },
  {
    path: 'semesters/:id',
    data: { pageName: 'Semester Details', parentCrumb: { label: 'Semesters', link: '/admin/semesters/directory' } },
    title: 'Semester Details | CampusFlow',
    loadComponent: () => import('./semesters/pages/semester-details/semester-details').then(m => m.SemesterDetails),
  },
  {
    path: 'course-offerings/overview',
    data: { pageName: 'Course Offerings' },
    title: 'Course Offerings Overview | CampusFlow',
    loadComponent: () => import('./course-offerings/pages/course-offering-overview/course-offering-overview')
      .then(m => m.CourseOfferingOverview),
  },
  {
    path: 'course-offerings/:id',
    data: { pageName: 'Offering Details', parentCrumb: { label: 'Course Offerings', link: '/admin/course-offerings' } },
    title: 'Offering Details | CampusFlow',
    loadComponent: () => import('./course-offerings/pages/course-offering-details/course-offering-details')
      .then(m => m.CourseOfferingDetails),
  },
  {
    path: 'course-offerings',
    data: { pageName: 'Course Offerings' },
    title: 'Course Offerings | CampusFlow',
    loadComponent: () => import('./course-offerings/pages/course-offering-directory/course-offering-directory')
      .then(m => m.CourseOfferingDirectory),
  },
  {
    path: 'students/:id',
    data: { pageName: 'Student Profile' },
    title: 'Student Profile | CampusFlow',
    loadComponent: () => import('./students/pages/student-details/student-details').then(m => m.StudentDetails),
  },
  {
    path: 'courses',
    data: { pageName: 'Courses' },
    title: 'Courses | CampusFlow',
    loadComponent: () => import('./courses/pages/course-list/course-list').then(m => m.CourseList),
  },
  {
    path: 'courses/overview',
    data: { pageName: 'Courses' },
    title: 'Courses Overview | CampusFlow',
    loadComponent: () => import('./courses/pages/course-overview/course-overview').then(m => m.CourseOverview),
  },
  {
    path: 'courses/:id',
    data: { pageName: 'Course Details', parentCrumb: { label: 'Courses', link: '/admin/courses' } },
    title: 'Course Details | CampusFlow',
    loadComponent: () => import('./courses/pages/course-details/course-details').then(m => m.CourseDetails),
  },
  {
    path: 'programmes',
    data: { pageName: 'Programmes' },
    title: 'Programmes | CampusFlow',
    loadComponent: () => import('./programmes/pages/programme-list/programme-list').then(m => m.ProgrammeList),
  },
  {
    path: 'programmes/overview',
    data: { pageName: 'Programmes' },
    title: 'Programme overview | CampusFlow',
    loadComponent: () => import('./programmes/pages/programme-overview/programme-overview')
      .then(m => m.ProgrammeOverview),
  },
  {
    path: 'programmes/:id',
    data: { pageName: 'Programme Details', parentCrumb: { label: 'Programmes', link: '/admin/programmes' } },
    title: 'Programme Details | CampusFlow',
    loadComponent: () => import('./programmes/pages/programme-details/programme-details').then(m => m.ProgrammeDetails),
  },
  {
    path: 'departments',
    data: { pageName: 'Departments' },
    title: 'Departments | CampusFlow',
    loadComponent: () => import('./departments/pages/department-list/department-list').then(m => m.DepartmentList),
  },
  {
    path: 'departments/overview',
    data: { pageName: 'Departments' },
    title: 'Department overview | CampusFlow',
    loadComponent: () => import('./departments/pages/department-overview/department-overview')
      .then(m => m.DepartmentOverview),
  },
  {
    path: 'departments/:id',
    data: { pageName: 'Department Details', heading: 'Department details', parentCrumb: { label: 'Departments', link: '/admin/departments' } },
    loadComponent: () => import('./departments/pages/department-details/department-details').then(m => m.DepartmentDetails),
  },
  {
    path: '',
    pathMatch: 'full',
    title: 'Admin Dashboard | CampusFlow',
    loadComponent: () =>
      import('./dashboard/dashboard')
        .then(m => m.AdminDashboard)
  },
  {
    path: 'faculties',
    data: { pageName: 'Faculties' },
    title: 'Faculties | CampusFlow',
    loadComponent: () =>
      import('./faculties/pages/faculty-list/faculties').then(m => m.Faculties)
  },
  {
    path: 'faculties/overview',
    data: { pageName: 'Faculties' },
    title: 'Faculty overview | CampusFlow',
    loadComponent: () => import('./faculties/pages/faculty-overview/faculty-overview').then(m => m.FacultyOverview),
  },
  {
    path: 'faculties/:id',
    data: { pageName: 'Faculty Details', parentCrumb: { label: 'Faculties', link: '/admin/faculties' } },
    title: 'Faculty details | CampusFlow',
    loadComponent: () =>
      import('./faculties/pages/faculty-details/faculty-details').then(m => m.FacultyDetails)
  }
];
