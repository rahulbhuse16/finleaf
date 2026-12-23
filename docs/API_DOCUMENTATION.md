# API through Phase 8

Set the client base URL to the service origin. Paths below are relative to /api/v1. Use JSON. Every write requires Origin matching FRONTEND_URL exactly and X-Finleaf set to 1. Send cookies with credentials for session operations. For protected routes use Authorization with the Bearer scheme and the current access token.

| Method and route | Inputs | Success |
| --- | --- | --- |
| POST /auth/register | name, email, password | 201 session, USER only |
| POST /auth/login | email, password | 200 session |
| POST /auth/refresh | Current refresh cookie | 200 session, rotated cookie |
| POST /auth/logout | Current refresh cookie | 204, cookie removed |
| GET /auth/me | Bearer | 200 profile |
| GET /users/me | Bearer | 200 profile |
| PATCH /users/me | Bearer and all editable fields | 200 profile |
| PATCH /users/me/password | Bearer, currentPassword and newPassword | 204, all sessions revoked |
| PATCH /admin/users/{id}/status | ADMIN bearer, status ACTIVE or SUSPENDED | 204, self-change forbidden |

A session returns accessToken, expiresIn in seconds and user. The refresh secret only travels in the HttpOnly finleaf_refresh cookie scoped to /api/v1/auth. The profile contains read-only id, email, currencyLocked and role plus editable name, timezone, currency, monthlyTarget, spendingLimit, reminders and notifications. Submit monthlyTarget and spendingLimit each as a decimal string with at most 17 integer digits and two fractional digits. Use IANA zones and ISO 4217 currency codes. Profile edits replace all editable fields together.

New passwords require at least 12 characters and no more than 72 UTF-8 bytes. Names are limited to 80 characters. Registration does not accept a supplied role. Default preferences are INR, Asia/Kolkata, zero target and both notification choices enabled.

## Errors

Application errors include status, code, message, path, timestamp and fields. Typical responses include 400 for invalid fields, 401 for an invalid session, 403 for insufficient privileges or missing origin protection, 404 for unknown account, 409 for conflicts and 429 for rate limiting. A rejected CORS request can be blocked by the framework before application error handling. Credential endpoints share 12 attempts per peer IP per minute. Refresh and logout share 60 per minute.

## Administration

There is no public administrator creation endpoint. A trusted database operator must independently verify ownership of a registered account and its UUID before promotion. Email ownership is not verified by this phase. Within a single transaction, lock the verified user row, change its role to ADMIN, revoke its existing refresh rows, record an operator audit event and commit. Verify exactly one user was updated. Require a new login. Use the same process for demotion. Never grant users database credentials.

## Operations

GET /actuator/health is public and omits component details. Local development exposes GET /v3/api-docs and /swagger-ui.html. The interactive documentation is served from the backend origin. Use the application or an HTTP client supplying the required origin and header to perform writes.


## Ledger

All 15 operations require the owner’s bearer token. Mutation requests also need the write headers described above. IDs and the transaction submission key are UUIDs. Send monetary values as plain decimal strings with at most 17 integer digits and two fractional digits. Returned amounts are strings. Dates use YYYY-MM-DD.

| Method and path | Inputs and response |
| --- | --- |
| GET /accounts | Account list including balance, reserved, available, currency and version |
| GET /accounts/{id} | One owned account |
| POST /accounts | name, kind (BANK or CASH), openingBalance. Returns 201 |
| PATCH /accounts/{id} | Same fields plus current version. Returns updated account |
| GET /categories | Categories including archived flags |
| POST /categories | name and kind (INCOME or EXPENSE). Returns 201 |
| PATCH /categories/{id} | name, original kind and version |
| DELETE /categories/{id}?version=0 | Archive using the actual current version. Returns 204 |
| GET /transactions | Filtered page with items, total, totalPages, page and size |
| GET /transactions/{id} | One live entry |
| POST /transactions | Entry fields below and Idempotency-Key header. Returns 201 |
| PATCH /transactions/{id} | Complete entry fields and current version |
| DELETE /transactions/{id}?version=0 | Soft delete with current version. Returns 204 |
| GET /transactions/summary | Income, expenses, netCashFlow, savingsRate, currency, entries and categories |
| GET /transactions/export | UTF-8 CSV with all matching rows, including transfers |

Entry fields are kind, accountId, amount, postedOn, optional note up to 240 characters, categoryId and destinationId. Use a matching category and a null destination for INCOME or EXPENSE. TRANSFER requires a different owned destination and a null category. Reuse a key only to retry the original create. An identical live submission returns the existing record. Different content or a removed record conflicts.

List, summary and export accept inclusive from and to dates, kind, accountId (either transfer leg), categoryId and literal case-insensitive search over notes, category and account names. Omitted dates are unbounded. List and export support sort values NEWEST, OLDEST, HIGHEST or LOWEST. List uses zero-based page and size 1–100, default 10.

Validation errors return 400. Missing or foreign resources return 404 on direct access. Conflicts including stale revisions and locked currency return 409. Changes causing a negative end-of-day balance return 422. Null savingsRate indicates zero eligible income.


## Habits

The same bearer, origin and write-header rules apply. Dates use YYYY-MM-DD in the profile time zone. Paths below are relative to /api/v1.

| Method and path | Inputs and response |
| --- | --- |
| POST /habits | Create fields below. Returns 201 with the habit card |
| GET /habits | All owned habit cards including paused and archived |
| GET /habits/{id} | One card with current period, stats and up to 14 recent periods |
| PATCH /habits/{id} | name, status (ACTIVE or PAUSED), reminder, challenge and version. Returns updated card |
| DELETE /habits/{id}?version=0 | Archive with the actual version. Returns 204 |
| POST /habits/{id}/complete | Optional JSON date field. Defaults to today. Returns 201 and updated card |
| DELETE /habits/{id}/completions/{completionId} | Undo a manual check-in. Returns updated card |
| GET /habits/{id}/history | Latest first, zero-based page and size 1–100 (default 35), total and totalPages |
| GET /habits/summary | Local today and timezone, counts, enabled preferences and due habit names |

Create requires name (1–100 characters), frequency (DAILY, WEEKLY, MONTHLY) and rule (MANUAL, EXPENSE, INCOME, TRANSFER, GOAL). TRANSFER also requires destinationId and a positive decimal minimum of up to two fractional digits. GOAL requires a positive minimum and no destinationId. For other rules omit both. Optional reminder uses local HH:mm and challenge is a whole number from 2 through 365. Supply null to clear either setting on a full edit. To pause or resume, resubmit these editable fields along with the updated status and current version.

Each history slot reports start, end, state, event and checkInDate. States are DONE, MISSED, OPEN and SKIPPED. The event ID refers to a manual completion or the transaction or goal contribution indicated by source. Only manual completion IDs are accepted for undo. The suggested checkInDate is the last eligible elapsed day of that period. For a specific day use the date field directly.

Status 400 covers invalid dates or invalid rules. Missing and foreign IDs return 404. Duplicated periods, archived writes, stale versions, and attempts to check in while paused return 409.

## Savings goals

Use /api/v1, bearer authentication and the write headers described above. Supply a UUID Idempotency-Key for every POST. An identical retry returns the current card without a second insertion. Conflicting reuse returns 409.

| Method and path | Input and result |
| --- | --- |
| GET /goals | All owned cards including archived goals |
| GET /goals/{id} | One card |
| POST /goals | name (1–100 characters), targetAmount and ISO targetDate. Returns 201 and card |
| PATCH /goals/{id} | Same fields plus current version. Returns updated card |
| DELETE /goals/{id}?version=0 | Replace 0 with current version. Archives and returns 204 |
| POST /goals/{id}/contributions | accountId and amount. Returns 201 and card |
| POST /goals/{id}/withdrawals | accountId and amount. Returns 201 and card |
| GET /goals/{id}/contributions?page=0&size=10 | Both movement kinds, newest first. Size 1–100. Returns items, total, page, size and totalPages |

Use positive decimal amounts with up to 17 integer digits and two fractional digits. Cards include id, name, currency, targetAmount, targetDate, saved, remaining, monthlyRequired, percent, overdue, status (ACTIVE, COMPLETED or ARCHIVED), version and funding by account. Money and percent are decimal strings. Overdue and archived goals have no monthly estimate. Fetch a fresh version after each movement.

Foreign goals return 404. Stale versions, duplicate current names and changes to archived goals return 409. Insufficient available funds, excessive withdrawals and ledger changes that would leave reservations unbacked return 422.

## Wealth

Use the authenticated /api/v1 base and write headers above. Replace {book} with assets or liabilities. Amounts are nonnegative decimal strings with up to 17 integer digits and two fractional digits.

| Route | Contract |
| --- | --- |
| GET /{book}?archived=false | Active items by default. Pass true for archived items only |
| POST /{book} | Send name (1–100 characters), category and amount. Returns 201 and the item |
| PATCH /{book}/{id} | Send name, category, amount and current version. Returns updated item |
| DELETE /{book}/{id}?version=0 | Supply current version. Archives permanently and returns 204 |
| POST /assets/{id}/valuations | Send amount and version. Returns 201 and updated asset |
| GET /{book}/{id}/valuations | Recorded amount changes, newest first, with UTC recordedAt |
| GET /wealth/summary | currency, current, previous, growth, growthPercent, accounts and allocation |
| GET /wealth/history?period=MONTHLY | DAILY, MONTHLY or YEARLY. Returns ascending points for 30 days, 12 months or 10 years |
| GET /wealth/allocation | assets, investments and liabilities. Each contains category, amount and percent |

Assets accept FIXED_DEPOSITS, MUTUAL_FUNDS, STOCKS, GOLD, REAL_ESTATE or OTHER_ASSETS. BANK and CASH come from accounts. Liabilities accept PERSONAL_LOAN, EDUCATION_LOAN, CREDIT_CARD_DEBT, HOME_LOAN or OTHER_LIABILITIES. Items include id, name, category, amount, archived and version. Refresh the version after changes. Foreign records return 404, invalid inputs 400 and stale writes, archived edits or duplicate names 409.

Points include day, totalAssets, totalLiabilities and netWorth. The previous point is the last observation in the preceding calendar month. Both growth fields are null without it. A nonpositive baseline yields null growthPercent.

## Dashboard

All four read operations require a bearer token. The server selects the owner from the authenticated subject. Each accepts optional month=YYYY-MM and defaults to the current calendar month in the profile time zone. Invalid or future months return 400. Monetary values and percentages are decimal strings.

| GET route relative to /api/v1 | Response |
| --- | --- |
| /dashboard/summary | today, currency, selected, cashFlow, spending, recent, balances, wealthChange, activeHabits, completedHabits, habits, calendar, activeGoals, goals and insights |
| /dashboard/cash-flow | Six chronological months ending at the selection. Each has month, income, expenses, savings and nullable savingsRate |
| /dashboard/spending | Selected month expense groups with name, amount and percent, largest first |
| /dashboard/insights | Rule-based observations with topic and text. An empty array indicates insufficient evidence |

Summary embeds all three breakdowns. Recent contains the latest five entries in the month. Balances contains current availableCash, reserved, investments and netWorth. WealthChange is an absolute change since the last snapshot of the previous month, or null. GET /wealth/history supplies chart points separately. Habit and goal totals count all active records. Preview lists show up to five habits and three goals. Calendar provides completed and eligible counts by date for the past 14 days.

## Notifications, feedback and administration

All routes below are relative to /api/v1. Use a bearer token plus the existing origin and X-Finleaf headers for writes. Paginated lists return items, total, page, size and totalPages. Page numbers start at zero and size ranges from 1 to 100. The profile update accepts an optional nonnegative spendingLimit with up to 17 integer and two fractional digits. Omission retains the old limit.

| Route | Input and response |
| --- | --- |
| GET /notifications | Owner inbox, newest first. Default size 8. Items contain id, kind, title, message, createdAt and nullable readAt |
| GET /notifications/unread-count | Object containing count |
| PATCH /notifications/{id}/read | 204. Repeated calls preserve the first read timestamp. Foreign IDs return 404 |
| PATCH /notifications/read-all | 204. Marks all unread messages for this owner across all pages |
| POST /feedback | UUID Idempotency-Key header. Send kind FEEDBACK or COMPLAINT, subject 1–120 and message 1–2000 characters. Returns 201 with ticket. Conflicting key reuse returns 409 |
| GET /feedback/me | Owner requests, newest first. Default size 5 |
| GET /admin/dashboard | Current population, account statuses, active habits, habitRate, completedGoals, goals, goalRate, dailyActive and pendingFeedback |
| GET /admin/analytics | Six ascending UTC months with registered, registrations, monthlyActive, engagement and transactions |
| GET /admin/users | Filter by search over name or email and optional status ACTIVE or SUSPENDED. Default size 10 |
| GET /admin/users/{id} | id, name, email, role, status, createdAt and nullable lastLogin for a member |
| PATCH /admin/users/{id}/status | Send status ACTIVE or SUSPENDED. Returns 204. Changing your own account or an administrator is forbidden |
| GET /admin/feedback | Optional kind and status filters. Default size 10. No submitter contact or financial records |
| PATCH /admin/feedback/{id}/status | Send current version and status PENDING, IN_PROGRESS or RESOLVED. Returns updated ticket. Stale versions return 409 |

Tickets contain id, kind, subject, message, status, version, createdAt and updatedAt. Anonymous access returns 401. Authenticated non-admins receive 403 on admin routes. Invalid page bounds return 400.

## Production browser routing

With VITE_API_BASE_URL unset, the production client calls /api/v1 and /actuator/health on its own origin. Configure the two proxy destinations in [Deployment](DEPLOYMENT.md). Keep these paths out of the SPA fallback. An anonymous refresh should return 401 when the service is healthy. The initial session request allows 240 seconds for startup. Normal requests allow 12 seconds.
