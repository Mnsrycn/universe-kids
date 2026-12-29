# Universe Kids V11 — Full Rebuild Blueprint

## Objective
Replace the legacy single-page interface with a genuinely modular application. This is a structural and UX rebuild, not another CSS overlay. The current production application remains intact until the replacement passes acceptance tests.

## Non-negotiable preservation rules
- Keep Firebase project `universe-kids` and the existing Firebase Authentication users.
- Keep the administrator email exactly `mansouriy499@gmail.com`.
- Do not delete, rename, bulk-migrate, or silently reinterpret existing Firestore documents.
- Keep the current collections and document identifiers compatible unless a reviewed migration is explicitly approved.
- Keep the existing role model: administrator, secretary, infant teacher, preschool teacher, preparatory teacher, tutoring teacher.
- Keep the existing web/PWA deployment path; produce an Android APK only from a tested web release.
- Do not introduce an offline/demo data mode or an AI assistant.

## Architecture target
Use a small, dependency-light ES-module architecture suitable for GitHub Pages:
- `index.html`: semantic app shell and route mount points only.
- `src/app.js`: bootstrap, auth lifecycle, global error handling.
- `src/core/firebase.js`: Firebase initialization and shared SDK handles.
- `src/core/session.js`: authenticated user, role resolution, permission-aware navigation.
- `src/core/router.js`: client-side navigation and guarded routes.
- `src/core/store.js`: observable in-memory state and loading/error states.
- `src/services/*`: Firestore repositories and domain services; no UI markup.
- `src/features/<feature>/*`: feature-specific screens, components, and controllers.
- `src/ui/*`: shared layout, dialogs, forms, tables, notifications, loading and empty states.
- `styles/tokens.css`, `styles/layout.css`, `styles/components.css`, `styles/responsive.css`: one coherent design system.
- `tests/*`: unit-level domain tests and static validation scripts.
- Keep Firebase rules/indexes, PWA manifest, icons, and service worker at the deployment root.

## Product areas to rebuild
1. Authentication, account state, role-aware navigation, sign-out.
2. Management dashboard: enrolment, attendance, expired subscriptions, unpaid balances, revenue, expenses, staff presence, overdue tasks.
3. Children: enrolment, search/filter, full child profile, photo support, emergency details, authorized pickup people and pickup log.
4. Nursery attendance: infant, preschool, preparatory groups; daily attendance and monthly summaries.
5. Tutoring: student, school year, subject, 8-session cycle and attendance.
6. Subscriptions and billing: rolling 30-day nursery periods from the correct start/payment date; 8 tutoring sessions; payment ledger, debt tracking, receipts and invoices.
7. Staff: staff directory, roles, attendance, 30-day salary periods, advances, absence deductions and payroll reports.
8. Expenses and cashflow.
9. Nursery operations: rewards, annual calendar, meals, child album, monthly development reports, birthdays, inventory.
10. Archives and monthly PDF reports.
11. Parent QR access now; parent accounts/portal later, with account creation inside the app and child linking.
12. PWA install/update flow and a separately built Android wrapper with reliable print/back navigation and push-notification capability assessment.

## Data compatibility contract
The first implementation phase is read-only against production-shaped data. Each feature repository must document:
- collection and document ID format;
- fields read and written;
- role permissions expected from Firestore rules;
- transaction boundaries and duplicate-payment protection;
- date/time and currency handling;
- legacy-field fallback behavior.

Existing collections identified in the current rules/code include:
`children`, `tutoring`, `attendance`, `payments`, `paymentTransactions`, `settings`, `users`, `meta`, `periodHistory`, `monthlyArchives`, `childDailyLogs`, `staffPayrollSettings`, `staffAttendance`, `staffAdvances`, `staffLeaves`, `staff`, `parentAccessTokens`, and `childProfiles` (the current child profile implementation also stores profile records in `meta`; this discrepancy must be resolved by inspection, not by moving records automatically).

## Design direction
- Arabic-first RTL, accessible Cairo typography, clear hierarchy and generous spacing.
- Desktop: persistent sidebar, contextual page header, useful dashboard grids and data tables.
- Mobile: compact top bar, bottom navigation, touch-friendly cards/forms, no horizontal overflow.
- Consistent status language for active, expired, unpaid, absent, pending and archived records.
- Every screen must include loading, empty, error, permission-denied and success states.
- Forms require validation, confirmation for destructive actions, and clear save feedback.
- Printing must use a dedicated print layout and provide a reliable return path to the app.

## Delivery sequence and gates
### Gate 0 — Inventory and compatibility
Map all existing UI actions, Firestore reads/writes, data fields, roles, and deployment/build setup. No production writes.

### Gate 1 — New application foundation
Build the new shell, authentication/session layer, router, design system, error handling and test harness. Keep legacy app available on the current main branch.

### Gate 2 — Core daily operations
Rebuild attendance, children, tutoring, subscriptions, payments, receipts and child profiles. Verify against a non-production Firebase environment or carefully controlled test fixtures.

### Gate 3 — Administration
Rebuild dashboard, staff, payroll, advances, deductions, expenses, operations modules, archives and PDF reports.

### Gate 4 — PWA and Android
Validate service-worker cache invalidation, install/update behavior, printing, Android back navigation and notification feasibility. Build a new APK only after web acceptance.

### Gate 5 — Release
Run static checks, domain tests, role-based acceptance tests and mobile/desktop checks. Review Firestore rules separately. Merge only after all release gates pass.

## Known defects to explicitly test
- Nursery subscription period is rolling 30 days from its start/renewal date, not a calendar month.
- A payment must activate or renew the correct period exactly once and must not lose or hide debt history.
- Tutoring cycles complete at 8 attended sessions (or the configured target).
- Attendance must be blocked outside valid periods and by role/group.
- Staff salary periods, advances and configurable absence deductions must calculate transparently.
- Receipt/invoice printing and returning from print view must work inside the Android wrapper.
- PWA/service-worker updates must not leave users on stale HTML/CSS/JS assets.

## Current baseline
- Main branch commit at blueprint creation: `764a5bfd1a645a2a6fa18cb0532c417391ef2212`.
- Current application is a 1,111-line `index.html` with inline CSS and application logic plus four auxiliary JS files. `v10.css` is a visual layer over the legacy markup; it is not the V11 rebuild.
- Rebuild branch: `rebuild/v11-full-rebuild`.
