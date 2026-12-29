# V11 implementation status

## Completed in the isolated rebuild branch
- New Arabic RTL V11 application entry point at `v11/index.html`, separate from the production root page.
- Responsive desktop/mobile design system and role-aware navigation.
- Firebase Authentication bootstrap using the existing project configuration and administrator email `mansouriy499@gmail.com`.
- Active staff-role resolution through existing `users/{uid}` records.
- Read-only dashboard indicators scoped to the signed-in role.
- Children directory with group-scoped teacher visibility, name search, and child registration, editing and deletion for administrator/secretary. Editing preserves the current subscription dates and payment history.
- Optional child transport enrollment stored as `children.transport`, with a configurable transport price included in the subscription amount.
- Child profile form using the existing legacy `meta/childProfile_{childId}` document path and field names.
- Authorized pickup contacts using existing `meta` documents with `type: pickupContact`, including add, edit and activate/deactivate actions for administrator/secretary.
- Tutoring student directory and registration using existing `tutoring` fields (`name`, `year`, `subject`, `start`, `target`, `num`, `phone`), with current-cycle attended-session counts.
- Nursery and tutoring attendance screens using the existing `attendance/{childId}_{date}` document IDs and `p`/`a` status values.
- Attendance guards for role/group, future dates, rolling 30-day nursery periods and configured tutoring session targets.
- Finance workspace for administrator/secretary: current nursery and tutoring subscription balances, subscription payments, rolling 30-day renewal, tutoring renewal after the configured attended-session target, duplicate-payment protection, transport fees, and period-history debt flags.
- Finance renewal reconciles an existing period-history record's paid flag against the payment ledger, preventing a stale unpaid-debt label after a payment was recorded.
- Finance period status uses the browser's local date rather than UTC, avoiding date-boundary errors for Algeria.
- Administrator-only price settings and expense management using the existing `settings/prices` document and `meta` records with `type: expense`.
- Attendance remains recordable after nursery subscription expiry; the attendance record is flagged for financial debt review rather than blocking attendance.
- Automated syntax checks and unit tests for role navigation, dashboard counts, subscription boundaries, tutoring session caps and renewal, payment idempotency, transport fees, child editing/deletion, current-cycle session counts, child-profile storage and pickup-contact storage.

## Verification
- GitHub Actions workflow: `V11 validation`.
- Latest completed validation for commit `a09dfac95692ae82612b50f3c478260e3bd28e07` passed both `npm run check:v11` and `npm run test:v11` in GitHub Actions.
- The latest finance tests include reconciliation of an already-existing archived debt record when the corresponding payment exists.
- No production data migrations, bulk writes, deletions or Firestore security-rule changes were performed.

## Important limitations still open
- Child photo upload, safe archiving, detailed profile history and pickup handover log.
- Tutoring student editing, cycle-specific attendance corrections and session-history management.
- Full debt lifecycle remains incomplete: expired attendance is flagged for financial review and unpaid periods are visible, but attendance has not yet been converted into quantified debt entries and historical debt settlement is not yet implemented.
- Receipts and invoices are not yet implemented.
- Staff directory, attendance, salary periods, advances and deductions.
- Operational tools, reports, monthly PDF archive integration and parent QR access.
- Browser/device acceptance testing against the live Firebase project, including all six roles.
- PWA service-worker integration and Android APK build.
- V11 is not the production root page, has not been merged to `main`, and is not yet a release.

## Safety
- The production `main` branch remains unchanged by this rebuild.
- V11 is an isolated development app. Do not direct real staff to use it until browser acceptance tests and a controlled Firebase test plan are complete.
- No live Firebase account was used to validate these new write paths in this work session.

## Preview source
The source is in the `rebuild/v11-full-rebuild` branch under `v11/index.html`. It is not a published GitHub Pages preview.
