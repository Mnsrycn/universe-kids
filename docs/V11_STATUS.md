# V11 implementation status

## Completed in the isolated rebuild branch
- New Arabic RTL V11 application entry point, responsive premium admin layout, role-aware navigation and Firebase authentication.
- Existing Firebase project and six role model retained; administrator email remains `mansouriy499@gmail.com`.
- Children directory with group-scoped teacher visibility, search, registration, editing, deletion and compressed photo upload for administrator/secretary. On administrator sign-in, children with no recorded presence for 60 days and an enrolment older than 60 days are soft-archived; managers can restore them. No attendance, payment or child record is physically deleted by this automation.
- Child profile form stored at the legacy `meta/childProfile_{childId}` path, with previous versions saved and viewable in a profile history.
- Authorized pickup contacts with add/edit/activate/deactivate, plus a verified child handover log for administrator.
- Tutoring directory with registration, editing and safe archiving; attendance counts are tied to the current cycle.
- Nursery/tutoring attendance uses legacy IDs and statuses; rolling 30-day nursery expiry, 8-session tutoring target, role/group checks and future-date guards are applied.
- Nursery attendance can still be recorded after expiry and is flagged for financial review instead of being blocked. An administrator can approve a reviewed daily pro-rata debt (suggested current 30-day fee ÷ 30) and the ledger supports partial/full settlement; absent days are not charged.
- Finance workspace for administrator/secretary: price settings, transport/meal fees, subscription payments, rolling renewals, duplicate-payment protection, period history, unpaid periods and expired-attendance review queue.
- Printable subscription invoices and payment receipts; payment records retain the child/service details needed to reprint them.
- Expenses, monthly cashflow indicators, CSV reports including staff advances/repayments and attendance-debt settlements, and dashboard indicators for staff attendance, revenue, expenses, payroll and net cashflow.
- Staff directory with add/edit/activate/deactivate, staff attendance for administrator/secretary, per-employee pay periods, configurable absence deductions, salary payment history, advances, partial advance settlement and leave records. Payroll processes the oldest unpaid period first and does not skip salary arrears.
- Nursery operations: rewards, calendar, meals, album, child development notes, birthdays, inventory and tasks, with edit and archive actions rather than destructive deletion.
- Monthly report page with Firestore snapshot archives including debt-ledger records, archive browsing and read-only record details; the previous month is archived when the administrator opens reports if no closed archive exists. Reports, archived snapshots and invoices can be printed/saved as PDF through the browser.
- Parent QR access without a parent account, with token expiry/revocation and a limited snapshot page.
- PWA manifest, service-worker registration, versioned cache and network-first asset refresh. Capacitor configuration and a GitHub Actions Android debug-APK build workflow are included; Firebase client configuration is bundled with the V11 web assets.
- Automated tests cover permissions, dashboard indicators, subscription/payment rules, finance review queue and receipt data, staff payroll arrears/advances, pickup handover, child profile history, archive retrieval and operations editing.

## Verification
- GitHub Actions workflow: `V11 validation`.
- Commit `2f0ebd49c8cfaecd1acefc792b2915512b283248` passed `npm run check:v11`, `npm run test:v11` (56/56), and `npm run test:rules` (6/6 Firestore emulator security tests) in GitHub Actions run `52619813339`.
- No production data migration, bulk write or deletion has been run.
- V11 Firestore rules passed six emulator security tests covering profile history, secretary period reconciliation, debt settlement permissions, teacher finance isolation, parent token expiry and teacher attendance writes. They remain changed only on this development branch and have not been deployed to the live Firebase project.

## Important limitations still open
- Automatic inactivity archival runs when an administrator signs in; there is no scheduled server-side job while nobody opens the app. It is a reversible soft archive, not a hard delete.
- No live browser/device acceptance testing against Firebase has been completed for all six roles.
- The attendance debt ledger uses an explicitly administrator-approved daily pro-rata amount based on the current price at approval time. It is not a retroactive historic-price calculator; the suggested amount must be reviewed.
- Monthly Firestore snapshots are automatic on opening reports after a month change; downloading a PDF remains a user-initiated browser print/save action, not a background PDF job.
- Parent QR page shows a limited snapshot created when the QR is generated; it is not a continuously live parent portal. Parent accounts/portal remain a later phase.
- Automatic inactive-child archival/deletion policy is not implemented; hard deletion remains a manual administrator/secretary action.
- GitHub Actions successfully built and uploaded `universe-kids-v11-debug-apk` in run `52619120613` (about 3.8 MB). It is an unsigned debug APK artifact, not a signed production/Play Store release. Native WebView printing and hardware-back handling require real-device testing; invoice/receipt views include an explicit in-app return button. External push notifications remain unconfigured and need an FCM VAPID key plus a trusted server-side sender.
- Detailed child-profile version history and a full historical tutoring-cycle ledger remain incomplete.
- V11 is not the production root page and must not be used by real staff until the rules and acceptance gates are completed.

## Safety
- The production `main` branch remains unchanged by this rebuild.
- V11 is an isolated development app. Do not direct real staff to use it until browser acceptance tests and a controlled Firebase test plan are complete.
- No live Firebase account was used to validate these new write paths in this work session.

## Preview source
The source is in the `rebuild/v11-full-rebuild` branch under `v11/index.html`. It is not a published GitHub Pages preview.
