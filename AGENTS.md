# School MS frontend development standards

## Architecture

Preserve the existing Angular 21 feature-based structure and working paths. Inspect the actual tree before adding files. The directory names below describe ownership and are not a mandate to create folders.

- `src/app/core/` owns auth, guards, interceptors, configuration, and application-wide services, models, and constants.
- `src/app/shared/` owns reusable components, layouts, configuration, directives, pipes, validators, and utilities. Keep existing layouts under `shared/layouts/`.
- `src/app/features/` owns auth, admin, teacher, student, profile, settings, and their feature-specific code. Keep each business domain's pages, components, services, models, and routes together as needed.
- Preserve the roles of `app.config.ts`, `app.routes.ts`, and `app.ts`.

Keep feature-specific components and API services in their domain, and reusable components in shared. Avoid duplicate artifacts, unused folders, and alternative architectures. Obtain explicit approval before moving working files.

## Angular CLI generation

Check whether the artifact already exists, confirm its path, and inspect project schematic settings before generating. Use the corresponding Angular CLI generator for every new component, service, guard, interceptor, directive, and pipe. Generate only what the task needs and review the result.

```bash
ng generate component shared/components/status-badge --style=scss --skip-tests
ng generate component features/admin/faculties/pages/faculty-list --style=scss --skip-tests
ng generate service features/admin/faculties/services/faculty --skip-tests
```

Each visual component has its own folder with the established short filenames and separate `.ts`, `.html`, and `.scss` files. Verify the template and stylesheet references. Use supported CLI options or schematic settings for conventions such as `.service.ts`. Preserve working artifacts when generating new code.

## Design system and reusable UI

Inspect `src/tailwind.css`, `src/styles.scss`, `shared/components/`, and `shared/layouts/` before writing UI. Verify token names against the implementation. Use the existing Tailwind CSS v4 utilities and CSS custom properties for semantic colors, light/dark themes, typography and fonts, spacing, radii, shadows, focus states, and motion. Use shared component SCSS where appropriate.

Reuse existing layouts, navigation, headers, form controls, drawers, tables, cards, feedback, and analytics components wherever they meet the need. Propose an extension when an existing component nearly fits. Generate a shared component only when genuine reuse justifies it, or a feature-local component when the UI is specific to that domain. Check the existing inventory before adding any component.

Keep brand colors and other design values centralized. Propose a shared token addition when a genuine gap exists. Obtain approval before adding hardcoded feature colors, competing token systems, fonts, independent button colors, new shadow or radius conventions, duplicate global styles, recreated Tailwind utilities, unnecessary inline styles, UI libraries, or feature-specific styling systems.

Use the shared button system for standard actions. Preserve primary, secondary, outline, ghost (currently named quiet), and danger variants and established sizes. Reuse the approved slide-from-left hover styling, including the indigo/violet primary gradient and navy overlay. Keep the animation scoped to appropriate actions, separate from sidebar links, dropdown entries, and icon-only controls.

## Forms and drawers

Reuse the shared `FormDrawer` for create and edit workflows. The requested drawer standard enters from the left, fills the viewport height, and uses approximately 55% width on desktop and 100% on mobile. Keep the shared overlay and animation, accessible focus management, consistent header/body/footer, and shared loading and submission behavior. Keep feature fields and validation in feature-specific Reactive Forms. Use the shared drawer for ordinary create and edit workflows.

The existing drawer currently enters from the right. Confirm the intended direction before changing the existing drawer or relying on the new direction in a feature.

## Angular and backend conventions

Use standalone Angular 21 components, constructor-based dependency injection, Signals and computed state where suitable, Reactive Forms, Angular Router, typed `HttpClient` services, `@if` / `@for`, Font Awesome CSS classes, and external HTML and SCSS. Preserve established patterns. Obtain approval before adopting a different state-management library or architecture.

Keep dedicated, typed API services in their domain directories. Match API methods and DTOs to the actual ASP.NET Core contracts. Presentational components consume inputs and emit actions. Keep HTTP calls in services and preserve authentication and role-based authorization.

Use `EduManage_Aurora_Campus_Refined.html` for approved visuals and interactions only. Use the Angular implementation and ASP.NET Core contracts as the source of truth. Exclude prototype records, simulated login or API operations, hardcoded dashboard statistics, role switching, and prototype business logic.

## Implementation and verification

Before changes, read this file, inspect the relevant feature, shared UI, design tokens, styles, services, and models, determine CLI generation needs, and identify the exact files in scope. Implement only the requested changes. If a request conflicts with these standards, stop and ask for clarification before changing the architecture.

After implementation, run `ng build`, fix errors introduced by the changes, check for duplicate UI and styles, and verify existing functionality. Report every created or modified file and explain any deviations from the standards.
