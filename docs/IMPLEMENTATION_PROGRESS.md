# Phase 1 — Project Foundation

**Status** — Local foundation built. Awaiting approval for Phase 2.

## Files and scope

All project files are new. No pre-existing project files changed.

- Root README and Git exclusions, plus seven documents in docs.
- Frontend package manifest and lockfile, environment example, Vite, TypeScript and Vercel settings, HTML, SVG artwork, React entry and providers, navigation registry, shell, preview, overview, API client and CSS.
- Backend Maven manifest, Docker files, environment example, Spring bootstrap, WebSecurity, base and profile YAML, V1__foundation.sql and reserved feature paths.
- Both applications have their own README and ignore rules.

## Verification

| Check | Observed result |
| --- | --- |
| TypeScript and Vite | npm run build passed on Node 20.19.0 after adjusting Windows script invocation |
| Java | Java 21 and Maven 3.9.11 compiled and repackaged the executable Spring Boot 3.5.16 JAR |
| Runtime | JAR started locally. Flyway history reported successful V1 and tracker schema present on isolated PostgreSQL 18.6 |
| Manual HTTP | Health returned 200 UP and the configured origin. Local OpenAPI returned empty paths. A denied GET returned 401 |
| Browser | Desktop overview showed API connected. At 375 px the drawer opened and navigated to Financial Habits |
| Static review | Checked project boundaries, allowlist, profiles and accounting design |

Flyway reported support through PostgreSQL 17. Prefer 17 until compatibility is rechecked. Docker engine was unavailable. The image, production hosting, tablet layout and financial calculations have not been verified. No automated testing infrastructure was added.

**Next milestone** — Authentication and User Management, including identity tables, login, registration, refresh rotation, roles and profile settings. No business features or seed data have been implemented.

# Phase 2 — Authentication and User Management

**Status** — Implemented locally. Awaiting approval for Phase 3.

## Changes

- Added V2__identity.sql, Account, Accounts, IdentityStore, Identity DTOs, IdentityService, AuthController, UserController, TokenService, RequestGuard and Errors. Updated WebSecurity, pom.xml, application.yml and the backend environment example.
- Added AuthProvider, AuthPage, session and validation modules, PasswordField, UserMenu, Settings and account CSS. Updated the client manifest and lockfile, App, entry point, route registry, shell, overview and Axios service.
- Updated setup guides, architecture, database design, API, deployment and progress notes. The full [endpoint list](API_DOCUMENTATION.md) includes registration, login, refresh, logout, current user, profile, password and administrator status changes.

## Verification

- Java 21 compilation and executable JAR packaging passed. Local Spring Boot started and health returned UP. PostgreSQL 18.6 recorded successful V1 and V2 migrations. The earlier Flyway compatibility warning applies.
- TypeScript and Vite production build passed. Rollup removed two misplaced optimization annotations in Zod. The final build split authentication, settings and validation code.
- Manual HTTP checks observed public registration as USER, authenticated profile access, 401 after logout, 403 without the custom write header and 403 for a regular user attempting an administrator action. A temporary local administrator suspended and reactivated a disposable user. The operator was demoted and its sessions revoked.
- Browser checks covered signed-out settings redirect, registration validation, registration, restored settings after reload, preference save, password change, login with the new password, account menu, logout and the 375 px sign-in layout. Database inspection confirmed preference persistence, rotation and revocation. These browser checks preceded the final code-splitting adjustment.
- No automated testing infrastructure was added. Production TLS, proxy behavior, Docker, concurrent refresh races, rate-limit exhaustion and long-lived expiry were not exercised. No deployment was performed.

## Remaining scope

Email verification and password recovery are outside this milestone. Notifications only store preferences. Admin analytics and the management UI are reserved for Phase 8. The in-memory limiter is per instance. Deploy with same-site HTTPS origins and a trusted proxy configuration. Local disposable accounts are confined to the isolated database and are not seeded or exported.

**Next milestone** — Phase 3, financial accounts, categories, transactions, transfers and reports. Lock the base currency once financial records exist.

# Phase 3 — Financial Transactions

**Status** — Built and run locally. Awaiting approval for Phase 4.

## Deliverables

- New backend files under transaction include LedgerController, Ledger DTOs, LedgerStore, Reports, LedgerService, ReportService and LocalLedger. V3__ledger.sql adds accounts, categories, transactions, two reporting views, category provisioning, indexes and ownership constraints.
- New frontend files under features/transactions include Transactions.tsx, Activity.tsx, Dialog.tsx, Forms.tsx, ledger.ts and ledger.css. The UI covers account setup, category maintenance, income, expenses, transfers, corrections, confirmed deletion, filters, sorting, pagination, reports and CSV downloads.
- Modified backend pom.xml, WebSecurity and IdentityService. Updated frontend package files, App, Shell, Settings and API error handling. Revised the root README, architecture, API, database, accounting, deployment and progress guides.
- [API reference](API_DOCUMENTATION.md) covers four account operations, four category operations and seven transaction operations. Owner-level locking serializes ledger writes. Versions reject stale changes and owner-specific submission UUIDs deduplicate creates.

## Evidence

- Java 21 and Maven compiled and packaged version 0.3.0. Spring Boot started and the health endpoint returned UP. The isolated PostgreSQL database recorded successful Flyway versions 1–3. PostgreSQL 18.6 still exceeds the Flyway version’s tested range.
- Strict TypeScript and Vite builds passed. Rollup removed two misplaced Zod optimization comments. No automated testing infrastructure was added.
- Manual HTTP review recorded ₹65,000 income, ₹15,000 expense and a ₹10,000 transfer on ₹5,000 opening funds. Balances were ₹45,000 and ₹10,000. Net flow was ₹50,000 and savings rate was 76.92%. Repeating the transfer key returned the same UUID. An invalidating deletion returned 422. An expense correction to ₹14,500.25 produced ₹50,499.75 flow. A stale deletion returned 409.
- Manually reviewed search, amount sorting, pagination metadata, CSV contents, category creation, rename and archive, and rejected currency change. Another user received 404 for the first owner’s account and entry. The opt-in local example produced two income, seven expense and one transfer records. An independent new profile had 15 categories and zero entries.
- Browser review covered desktop and a 375 px viewport. Added a bank account and a fractional expense, inspected the report and inline insufficient-funds response, and confirmed deletion restored the opening balance. Minor report sizing, wording and settings changes were subsequently compiled. CSV contents were checked over HTTP, not through the browser download manager.

## Limits and next step

No hosted release, Docker verification, concurrency stress run or large export benchmark. Large ledgers may eventually need incremental daily balance projections and keyset export pagination. The current implementation recomputes daily balances on writes and uses offset batches for export. Current account balances cover the whole ledger regardless of filters.

Next milestone is Phase 4, the frequency-based financial habit engine. Habit logic has not been implemented.

# Phase 4 — Financial Habit Engine

**Status** — Implemented locally. Awaiting approval for Phase 5.

## Files and scope

- Added V4__habits.sql, Habit, Habits DTOs, HabitRepository, HabitStore, HabitService, HabitEngine, HabitController, HabitReminderJob and LocalHabits. Updated WebSecurity and Maven version.
- Added Habits.tsx, Editor.tsx, History.tsx, Reminders.tsx, model.ts and habits.css. Updated App, Shell, transaction and profile forms, package manifest and lockfile.
- Updated root README and architecture, database, API, business rules, deployment and milestone documentation. See [all nine habit operations](API_DOCUMENTATION.md).
- History is derived from local calendar periods, manual check-ins and live ledger evidence. Frequency and link rules are fixed at creation. A challenge measures consecutive completed eligible periods. Scheduled markers support signed-in reminders.

## Verification

- Java 21 compilation and executable JAR packaging passed. The first sample startup exposed a nullable version accessor issue. After correction the local JAR started with the example histories, health returned UP and PostgreSQL recorded successful migrations V1–V4.
- TypeScript and Vite production builds passed. The history chart loads separately. Rollup reported the same two Zod annotation warnings. No automated testing tools or cases were added.
- Manual API inspection found 33 completions among 39 eligible daily periods (84.6%) with three paused days. Filling a missed period increased the current streak from six to eleven. Undo restored six. A duplicate returned 409 and a paused date returned 400. The unfinished weekly period preserved a four-week run. Seven completed months spanned 30- and 31-day months.
- A scheduled reminder appeared in the authenticated summary. A ₹100 qualifying transfer cleared it. Editing to ₹99.99 reopened the period. Combining manual and linked evidence credited once. Undo showed the transaction and deleting that transaction reopened the period. Foreign habit reads and writes returned 404.
- Browser checks included an empty profile, sample cards, history calendar, performance bars, a history check-in, creating a seven-day challenge, pause, resume, archive, retained history access and logout. Desktop and phone-width layouts were inspected. The Vite development page reloaded while the lazy history module first loaded. The calendar and chart rendered on reopening.

## Limits

No hosted deployment, Docker run, throughput benchmark, leap-day or daylight-saving rollover exercise. Flyway still reports PostgreSQL 18.6 beyond its tested range. History is paged in the response but full owner history is loaded for calculation. Reminders are displayed within Finleaf and can lag by the scheduler and browser polling intervals. A central notification inbox is reserved for Phase 8.

**Next milestone** — Phase 5, Savings Goals. No savings-goal functionality was added in Phase 4.

# Phase 5 — Savings Goals

Version 0.5.0 adds goal creation, editing, permanent archiving, account-backed contributions and withdrawals, paged history, remaining amounts, monthly targets, overdue indicators and automatic completion or reopening. Current, Reached and Archived filters are available at /goals.

## Files and integration

- Created V5__savings_goals.sql and the goal package with Goals.java, GoalStore.java, GoalService.java and GoalController.java. Added frontend/src/features/goals with Goals.tsx, GoalDialog.tsx, model.ts and goals.css.
- Updated pom.xml, WebSecurity, Identity, IdentityStore, IdentityService, Ledger, LedgerStore, LedgerService, LocalLedger, Habits and HabitService. Updated frontend package files, App, Shell, session, Settings, transaction forms and balances, habit model, editor and history. Updated README, API, architecture, database, business rules and deployment guides.
- Eight /api/v1/goals operations cover list, detail, create, edit, archive, contribute, withdraw and history. The two V5 tables retain goal details and movements. Views calculate reservations and habit events. Owner locks coordinate ledger and goal changes. Idempotency keys protect retries. Goal allocations leave total wealth unchanged.

## Build and manual review

Java 21 compilation and Spring Boot packaging succeeded. TypeScript and the Vite production build succeeded. PostgreSQL applied V1 through V5. Manual HTTP checks covered edits, overdue dates, habit credit, currency locking, duplicate requests, archive history, stale revisions (409), foreign access (404) and insufficient funds (422). Reserving ₹4,500 of ₹5,000 left ₹500 available. Archiving restored ₹5,000 without changing cash flow.

Desktop and 375 px browser review used a disposable profile. A ₹37,000 contribution took Holiday fund from ₹13,000 to ₹50,000. Withdrawing ₹1,000 reopened it at 98% with ₹166.67 needed monthly. Mobile history showed all four movements. No automated tests were added or run.

Flyway warns that PostgreSQL 18.6 exceeds its tested range. Vite reported dependency annotation warnings. No concurrent load exercise, container run or hosted deployment was performed.

Next milestone pending approval is Phase 6 — Wealth Tracking.

# Phase 6 — Wealth Tracking

Version 0.6.0 adds /wealth, account-backed net worth, manual assets and debts, valuation history, archive filters, daily snapshots, monthly growth, daily/monthly/yearly trends and three allocation views.

## Files and decisions

- Created V6__wealth.sql, Wealth.java, WealthController.java, WealthService.java, WealthStore.java and SnapshotJob.java. Added Wealth.tsx, Editor.tsx, Charts.tsx, model.ts and wealth.css under frontend/src/features/wealth.
- Modified pom.xml, WebSecurity, IdentityStore, IdentityService, LedgerStore, LedgerService and LocalLedger. Updated frontend package files, App, Shell, Settings, README and the API, database, architecture, deployment, business rules and progress guides.
- Fourteen authenticated operations cover asset and liability lists, creates, edits, archives, both value histories, asset valuation updates, summary, history and allocation. The five new tables keep current items, amount changes and daily totals. Ledger and wealth writes share owner locks and refresh today's snapshot. Earlier days keep their recorded amounts.

## Manual review and limitations

Java 21 compilation, executable JAR packaging, TypeScript and Vite production bundling passed. Flyway applied V6. An initial scheduled query failed on a date alias. The corrected query ran after restart and created missing rows. The development profile showed ₹3,22,801 assets less ₹98,500 liabilities for ₹2,24,301 net worth, including ₹43,000 in reservations exactly once.

Manual HTTP checks covered negative net worth, asset updates, valuation history, debt edits, archives, invalid input, duplicates, stale versions, unauthenticated requests and cross-owner history. Browser review covered desktop, tablet and mobile. A disposable local profile with sample monthly observations showed growth from ₹24,000 to ₹30,000, or 25%. The single-point chart scale was corrected and rechecked. No synthetic past snapshots are created by the application. No automated tests were added or run.

No live deployment, container run, load measurement or real midnight rollover observation. Flyway reports PostgreSQL 18.6 beyond its tested range. Holdings need manual reconciliation. No live market feed or trading. Valuation lists are currently unpaged.

Next milestone pending approval is Phase 7 — Financial Dashboard.

# Phase 7 — Financial Dashboard

Version 0.7.0 replaces the navigation tiles with a live monthly overview, current balances, income and expense bars, category donut, wealth trend, transaction table, daily habit calendar, goal progress and rule-based insights. Month navigation carries through to Transactions.

## Files and integration

- Created Dashboard.java, DashboardController.java, DashboardService.java and DashboardStore.java under backend/src/main/java/com/financialtracker/dashboard. Added frontend/src/features/dashboard/model.ts, MonthlyCharts.tsx and dashboard.css.
- Modified Overview.tsx, App.tsx, Shell.tsx, Transactions.tsx, habits/model.ts, Settings.tsx, package.json, package-lock.json, pom.xml, WebSecurity.java and HabitService.java. Updated README, API, architecture, database, business rules, deployment and progress documentation.
- Added GET /api/v1/dashboard/summary, /cash-flow, /spending and /insights under the dashboard prefix. No new migration. Flyway validated all six existing migrations. A single consistent summary and parallel cached wealth history keep the page independent of per-record requests.

## Verification

Java compilation and executable Spring Boot packaging succeeded. TypeScript and Vite production bundling passed. Manual review used disposable local accounts. ₹77,000 income less ₹31,999 expenses produced ₹45,001 savings and 58.44%. The ₹2,000 internal transfer was excluded. ₹43,000 reserved left ₹44,801 available and net worth remained ₹2,24,301. An expense with no income produced negative savings and a null rate. Editing and deleting it changed and then cleared the month’s totals. Invalid future months returned 400 and unauthenticated reads returned 401.

Desktop, tablet and mobile browser review covered category expansion, balances, insights, habits, goal progress, empty month behavior and Transactions navigation. Fixed month loss on browser back and a CSS conflict after visiting Transactions. Verified both changes. No automated tests were added or run.

## Limits and next milestone

The dashboard uses calendar months. Custom ranges are available in Transactions. Habit calculations still process historical events, and no large-account performance benchmark, Docker run or public deployment was performed. Flyway warns that PostgreSQL 18.6 is beyond its tested range. Vite reported dependency annotation warnings.

Phase 8 — Notifications and Admin Panel is pending approval.

# Phase 8 — Notifications and Admin Panel

Version 0.8.0 adds the bell inbox, unread badges, read actions, preference controls, an optional spending threshold, eight notification types, feedback and complaint tracking, member access controls, aggregate KPIs and six-month usage exports.

## Changes

- Created V7__notifications_and_feedback.sql, PageResult.java, Inbox.java, NotificationController.java, NotificationJob.java, Feedback.java, FeedbackService.java, FeedbackController.java, Admin.java, AdminStore.java and AdminController.java.
- Added frontend features/notifications with Inbox.tsx, Feedback.tsx, shared.tsx and community.css, plus features/admin with Admin.tsx and Reports.tsx.
- Updated pom.xml, WebSecurity.java, Identity.java, IdentityStore.java, IdentityService.java, frontend package manifests, App.tsx, Shell.tsx, session.ts, Settings.tsx, README and the API, business rules, database, architecture, deployment and progress guides.
- Added four notification, two member feedback and six administrator operations. Retained and hardened the existing member status endpoint. V7 adds two tables, a preference column, supporting views, indexes and account notice trigger. Unique keys protect retries and scheduled delivery. Admin reporting aggregates in PostgreSQL.

## Build and manual verification

Java 21 compilation, executable Spring Boot packaging, TypeScript and Vite production bundling succeeded. Flyway applied V7 on the existing database and all seven migrations on a fresh isolated local database. After an interrupted local session, PostgreSQL completed automatic recovery. The API validated all seven migrations and returned UP after restart.

Manual API checks covered all eight notice types, pagination, read-all, disabled notifications, duplicate feedback retries, stale feedback updates (409), foreign notification IDs (404), member access to admin endpoints (403) and self-suspension prevention (403). Repeated scheduled processing showed no duplicate event keys. The initial sample showed one registered member, one monthly active member, ten ledger submissions, three active habits and 23% average goal funding across two goals.

Desktop and mobile browser review covered individual read status, feedback submission, member search, suspension confirmation, reactivation and complaint resolution. The prior session returned 401 after reactivation. Fresh sign-in displayed the resolution. Temporary review accounts were disabled and temporary admin roles removed in the separate review database. The primary preview has no provisioned administrator.

## Limits

No hosted deployment, load benchmark, container run or downloaded CSV inspection. Notifications are in-app and polling introduces delay. Scheduled scans can skip intermediate milestones between runs. Flyway warns that PostgreSQL 18.6 exceeds its tested range. Vite emitted dependency annotation warnings. No automated tests were created or run.

Phase 9 was approved and is recorded below.

# Phase 9 — Final integration and deployment

Published [Finleaf](https://finleaf-habits.vercel.app) on Vercel Hobby and Render Free on December 22, 2026. Render built the existing public backend at 7a78347d60429e67785629751651de73c575ca60. GitHub is unchanged. The frontend build uses the local release files in this archive.

- Updated AuthProvider, session restoration, API origin selection and Vercel routing and headers. Updated the README, deployment guide and API notes. No additional endpoints or migrations.
- Built the production frontend and Java 21 Docker image. Ran as UID 10001 with 512 MiB and PostgreSQL 17. Flyway applied V1 through V7. Health returned UP.
- A disposable registration received USER and a Secure, HttpOnly, SameSite=Strict refresh cookie. The database recorded rotation and revocation. Member access to administration, an untrusted write origin and production API docs returned 403.
- A repeated income request with the same key produced one record. Income 2500.75 less expenses 200.15 gave savings 2300.60 (92.00%). An internal transfer left the total unchanged. Reserving 500 for a 2000 goal gave 25% progress and 2850.85 available. The linked habit received credit. Assets 4001 less debt 101 gave net worth 3900 in the dashboard and snapshot.
- Render applied all seven migrations to PostgreSQL 17. The direct and proxied health endpoints returned 200 UP. Vercel forwards API and health requests to the verified Render host. Session restoration allows 240 seconds because the first boot took nearly three minutes. Upstream timeouts may still require a retry.
- In the live browser /dashboard redirected to /login and Create an account opened /register. An anonymous refresh and dashboard summary returned 401. An empty registration returned 400. An untrusted origin returned 403. Logout returned 204 with a Secure, HttpOnly, SameSite=Strict cookie deletion and no-store. Successful account creation and signed-in activity were checked locally only to keep hosted analytics free of synthetic accounts.
- The hosted database expires January 21, 2027. The owner retained the default external network rule. No hosted administrator was provisioned. Export data before expiry. See [Deployment](DEPLOYMENT.md) for recovery and provisioning.

## Public homepage

The root route loads without an API call. The new Home component, responsive styles and valley illustration introduce spending, habits, goals and wealth. The interactive preview uses illustrative amounts only. Get started free and Sign in lead to the existing registration and login routes. Account pages still use the session provider and role checks. No API or migration changes.
