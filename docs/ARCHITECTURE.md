# Architecture

The React SPA and Spring Boot modular monolith deploy independently. PostgreSQL is shared across transactional modules. Hikari pools connections, Flyway owns DDL and Hibernate validates entity mappings. Open Session in View is off. Scheduling processes in-app habit reminders.

## Implemented identity flow

1. React Hook Form and Zod validate sign-in, registration and profile inputs. React Router limits access using AuthProvider. The server independently enforces roles and identifies the owner from the signed subject.
2. Spring Security accepts an explicit set of paths. CORS permits only the configured origin. RequestGuard requires that origin and a non-simple custom header for every write, including cookie actions. This replaces form-token CSRF checks for the API. An in-process IP limiter covers credential and session routes.
3. IdentityService coordinates JPA account locking and JDBC projections within Spring transactions. Registration writes an account, profile, activity and session together. Login checks BCrypt at cost 12. No password digest is returned.
4. Spring Security's JWT encoder and decoder use HS256 with an environment key. Access tokens include issuer, subject, role, session ID and expiry. Each authenticated request checks live session, role and account status against PostgreSQL. No server HTTP session is created.
5. Only the browser holds the original random refresh secret in an HttpOnly, SameSite=Strict cookie with Secure enabled outside local development. The database stores its digest. Rotation replaces it conditionally and preserves the absolute expiry. A previous cookie cannot renew again. Logout revokes that session. Password changes and suspension revoke all sessions.
6. The SPA keeps the bearer in memory. It restores the session on reload, renews before expiry and retries one unauthorized authenticated request after renewal. Web Locks coordinate cookie updates where available. BroadcastChannel signals sign-out across tabs. Query caches clear on user switches.

## Ledger, habits and goals

- **Ledger** — Validate a DTO. Lock the owner row before all ledger writes, including account, category and profile currency changes. Check submission uniqueness under this lock. Persist ledger entries and activity, then refresh affected summaries.
- **Habit** — Resolve a scheduled period in the user's zone, check eligibility, insert once and derive streaks. Manual and linked completions share a uniqueness key.
- **Goal** — Lock the owner row, verify ownership and free funds, append a contribution or withdrawal and derive completion state before commit.

Keep aggregate queries in repositories. Batch scheduled work and enforce unique snapshot and notification keys.


## Phase 3 implementation

LedgerController derives the owner from Authentication. LedgerService uses the same Spring transaction for JPA owner locking, JDBC writes, balance checks and activity logging. LedgerStore owns mutation queries. Reports shares one parameterized filter builder for list, summary and export, with an enum allowlist for sort expressions. ReportService uses repeatable reads within each response. The CSV writer quotes text, prefixes formula-like cells and reads 500 rows at a time.

The React transactions route loads on demand. Server queries are keyed by owner, endpoint and filter parameters. A mutation invalidates the owner’s ledger queries. Zod validates decimal strings. Intl formatting uses BigInt for the integer portion. A new transaction dialog retains the same request UUID across retries. Native dialogs handle keyboard focus and cancellation.


## Phase 4 implementation

HabitController derives the owner from the authenticated subject. HabitService serializes writes on the same owner row as ledger changes. HabitRepository handles versioned JPA entities. HabitStore uses JDBC for batched preferences, pauses and events. HabitEngine walks the resulting periods chronologically and returns derived streaks, challenge achievements and history. Read operations use repeatable-read snapshots.

HabitReminderJob runs every 30 seconds in batches of up to 500 with locked rows skipped. Due markers only change for a new reporting period or configuration. The summary suppresses completed, disabled, suspended, paused and archived reminders. Signed-in pages poll the summary every minute while active. Transaction and profile changes invalidate the owner’s habit queries. The history calendar and Recharts module load on demand.

## Phase 5 implementation

GoalController passes the authenticated owner to GoalService. GoalStore uses parameterized JDBC queries. Ledger writes and goal writes take the same owner lock inside the database transaction to prevent duplicate allocation of funds. Reads use repeatable-read snapshots. The service computes progress with BigDecimal and the profile calendar. The React client uses integer minor units for totals and refreshes ledger and habit data after goal changes.
## Phase 6 wealth

WealthController derives ownership from the authenticated subject. WealthService locks the user row before changes, validates revisions and delegates parameterized SQL to WealthStore. The server selects the book and history table from a closed enum. Summary reads use repeatable-read isolation. LedgerService writes the same daily snapshot after balance changes. SnapshotJob checks for missing local days every 15 minutes and inserts only the current day, ignoring conflicts. Earlier days remain unchanged. The React route loads Recharts on demand and refreshes owner-scoped queries after changes. Chart coordinates use numbers while currency labels retain the API decimal strings.

## Phase 7 dashboard

DashboardController delegates to DashboardService inside a read-only repeatable-read transaction. DashboardStore aggregates six months with one bounded ledger query using the existing owner/date index. Spending groups, balances and recent rows are projected in SQL. Goal and habit services load related data in batches. No individual request per habit, category or goal is required.

The lazy-loaded Overview route fetches a combined summary and prefetches the existing monthly wealth history concurrently. The chart shares its cache with Wealth Analytics. Query keys scope data by user and reporting options. Ledger, wealth, goal, habit and profile mutations invalidate relevant cached reads. While open, the overview refreshes its summary every minute and shows due habits from the same result. Month selection survives browser back navigation through the URL.

## Phase 8 access and notifications

WebSecurity requires ADMIN on /api/v1/admin/**. The React route and sidebar also check the session role. The existing identity service locks the target member, rejects self-changes and changes to other admins, revokes all sessions on suspension and records status changes. Reactivation requires a fresh sign-in. Public registration still creates only USER accounts.

Inbox and FeedbackService scope member requests to the authenticated ID. Read timestamps and feedback versions protect repeated updates. AdminStore uses SQL projections for user search and aggregate metrics. Feedback reviews store the reviewer ID. The queue displays supplied subject and message without attaching financial data. Six-month usage CSV export is built from aggregate numbers only.

HabitReminderJob marks due periods every 30 seconds. NotificationJob runs on a fixed delay of 60 seconds by default, inserts at most ten batches of 500 notices per invocation and skips duplicate owner/event keys. The UI polls unread counts every 30 seconds while signed in. Delivery is asynchronous. Eligible habit period evaluation expands historical dates in PostgreSQL and can be expensive for long histories.

## Hosted request path

The browser uses the Vercel application origin. Vercel forwards /api/v1/* and /actuator/health over HTTPS to the Render Docker service. The API checks the original frontend origin for writes. This keeps the strict refresh cookie scoped to the frontend host and its authentication path. Neither PostgreSQL credentials nor signing secrets belong in Vite configuration. Render connects to PostgreSQL using the internal Singapore hostname.
