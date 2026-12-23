# PostgreSQL design

V1 creates only tracker and revokes public privileges on that schema. Flyway records versions in public.flyway_schema_history with the default search path. Use an empty database with a dedicated owner allowed to create schemas. Explicitly qualify future tracker tables and JPA mappings.

## V2 identity tables

The users table stores a normalized unique email, BCrypt digest, role and account status. user_profiles shares its owner's UUID primary key and stores name, ISO currency, IANA zone, NUMERIC(19,2) target and reminder and notification choices. refresh_tokens uses one UUID per session, a unique SHA-256 digest, an absolute expiry, and rotation and revocation timestamps. Conditional updates replace the digest in place. user_activity_logs records registration, login, preferences, password changes and status transitions. V3 adds the first financial tables.

## Identity, ledger, habits, goals, wealth and support relationships

```mermaid
erDiagram
  users ||--|| user_profiles : configures
  users ||--o{ refresh_tokens : holds
  users ||--o{ user_activity_logs : generates
  users ||--o{ financial_accounts : owns
  users ||--o{ transaction_categories : defines
  financial_accounts ||--o{ transactions : source
  financial_accounts o|--o{ transactions : destination
  transaction_categories o|--o{ transactions : classifies
  users ||--o{ habits : tracks
  habits ||--o{ habit_completions : records
  habits ||--o{ habit_reminders : schedules
  habits ||--o{ habit_pauses : excludes
  habits ||--o{ financial_challenges : motivates
  users ||--o{ savings_goals : sets
  savings_goals ||--o{ goal_contributions : receives
  financial_accounts ||--o{ goal_contributions : backs
  users ||--o{ assets : owns
  assets ||--o{ asset_valuations : records
  users ||--o{ liabilities : owes
  liabilities ||--o{ liability_valuations : records
  users ||--o{ wealth_snapshots : captures
  users ||--o{ notifications : receives
  users ||--o{ user_feedback : submits
```

Use UUID keys, UTC timestamptz audit fields, local calendar dates, NUMERIC(19,2) and ISO 4217 codes. Include owner IDs in composite foreign keys for accounts, goals and categories. Enforce unique normalized emails, token digests, owner and request keys, habit and period starts, owner and snapshot dates, and owner and event keys. Index owner and posting date, account activity, due reminders and unread status. Archive records with dependent history.


## V3 ledger

financial_accounts links (user_id, currency) to the profile. transaction_categories holds owner-specific typed categories. V3 backfills existing users and a signup trigger creates five income and ten expense categories. A partial unique index protects active names by user and type. Archiving keeps historical references valid.

transactions stores one positive NUMERIC(19,2) amount, date, source, optional destination or category, revision, request UUID and audit timestamps. Composite foreign keys reject cross-owner references and incompatible category types. A unique owner/request pair survives soft deletion. Partial indexes cover posting date, accounts and categories.

tracker.ledger joins labels onto live entries. tracker.postings expands live entries into signed account changes. Both are views with no duplicated balances. Opening balances are explicit and apply before the earliest posting. Account, category and entry edits increment their own versions.


## V4 habits

The habits table stores owner, name, local start and archive dates, frequency, lifecycle state, rule, optional transfer criteria and the optimistic revision. A composite foreign key constrains a linked destination to the same owner. Non-archived names are unique per owner ignoring case.

habit_pauses permits only one open interval per habit. habit_completions stores manual check-ins with a unique habit and period start. habit_reminders and financial_challenges each have at most one record per habit. Reminder due_period represents the latest scheduled local period. Challenge progress is derived from the same streak history as the cards.

The tracker.period_start function anchors ledger dates to days, Monday-start weeks or calendar months. tracker.habit_events selects one source per owner, habit and period. Manual rows sort first. Other candidates come from live matching transactions, ordered by posting date and ID. The view avoids additional writes on a transfer, correction or deletion.

## V5 savings goals

V5__savings_goals.sql adds tracker.savings_goals with versioned changes and unique current names per owner. The append-only application history in tracker.goal_contributions identifies the source account, movement kind, amount and request key. Composite foreign keys enforce common ownership. The goal_allocations view nets movements by account and goal. account_funds derives balance, reserved and available amounts from the ledger and non-archived allocations. The existing habit event view becomes ledger_habit_events. The replacement habit_events view also includes qualifying contributions.

## V6 wealth

V6__wealth.sql adds assets and liabilities with profile currency references, nonnegative NUMERIC(19,2) amounts, versions and unique current names per owner and book. Asset_valuations and liability_valuations store one row per changed value with an owner and item foreign key. Wealth_items combines balances and current records. Wealth_totals aggregates by owner. Wealth_snapshots uses a (user_id, day) primary key and a generated net_worth. The capture_wealth function updates the current day inside the write transaction.

## Phase 7 reporting

The dashboard is read-only and requires no new migration. It uses V1–V6, including the ledger_dates index, ledger and account_funds views, assets, liabilities, wealth_snapshots, habit events and goal allocations. Monthly grouping supplies zero cash flows when no entries were recorded. Snapshot history never fills gaps with invented valuations.

## V7 notifications and feedback

V7__notifications_and_feedback.sql adds a nonnegative spending_limit to user_profiles, defaulting to zero. Notifications use a unique owner and event key, an owner history index and a partial unread index. User_feedback stores a unique submission key per user, a revision number and the last reviewing administrator. Queue and owner indexes support paginated reads. All times are timestamptz.

The account_alert trigger inserts notices from selected account activity records in the originating transaction. The active_habit_periods and goal_progress views derive completion and funding from recorded events. Alert_profiles and pending_alerts select eligible local-date events for scheduled delivery. No snapshot table duplicates member financial details for administrators.
