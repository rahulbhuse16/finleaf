# Business rules

## Accounting

Use BigDecimal and one base currency per user, initially INR. Reject mismatched currency and non-positive entries. Round monetary results to two decimals at posting and ratios only for display.

- Account balance equals explicit opening balance plus all posted inflows less outflows since opening. Recompute after edits or deletions. Do not add historical totals to an already computed balance.
- Net flow equals period income less consumption expenses. Savings rate equals 100 × net flow / income. Show unavailable at zero income. Internal transfers debit one account and credit another without changing income or consumption.
- Buying a holding moves cash into an asset. Count a holding once, using either an account balance or its latest standalone valuation. Net worth equals account balances plus standalone assets less liabilities. Growth equals current less previous worth. Divide by previous worth for percentage growth only if positive.
- Preserve daily snapshots and use the last available observation per month or year. Never fabricate missing history.

## Savings goals

Free funds equal account balance less outstanding allocations across all non-archived goals. Reject changes that would leave allocations unbacked. Withdrawals cannot exceed the goal's allocation on the source account. Keep archived history. Allocations do not change net worth.

Saved equals contributions less withdrawals. Progress equals 100 × saved / positive target. Complete at target and reopen below it. Divide positive shortfall by remaining monthly installments including the current and due months, rounding up to the smallest currency unit. Show overdue shortfall separately after the deadline.

## Habit schedules

Use local days, Monday-start weeks and calendar months. Exclude periods before creation, wholly paused periods and periods after archival. Count one completion per eligible period. Current streak allows an unfinished open period. A missed closed period breaks it. Longest streak is the maximum run. Rate equals completed / eligible periods, unavailable when none qualify.

## Admin metrics

Count registered, active-status and suspended accounts separately. New registrations use creation time in the reporting window. Daily and monthly active users count distinct users with meaningful recorded actions in the UTC day or month, excluding health and background requests. Engagement is monthly active users divided by registered users at month end. Count active habits by status and average eligible completion ratios across habits. Count completed goals and average capped saved-to-target ratios across non-archived goals. Count monthly ledger submissions and unresolved feedback. Use aggregate queries and omit personal balances.


## Phase 3 decisions

- Checking and savings balances use BANK. Physical cash uses CASH. Both require nonnegative openings. An account, a goal or a GOAL habit locks the profile currency. Transactions cannot be future-dated in the profile time zone.
- Posted days have no intraday order for solvency. Every daily closing balance must remain nonnegative. Backdated activity, opening corrections, edits and deletions recheck historical closes before commit.
- Each transfer contributes a negative source leg and positive destination leg. Income and expense totals ignore both legs. The report groups matching rows by category name and type. Rate is rounded half up to two decimals, with a dash for zero income.
- Account names and category renames appear throughout history. Archived categories remain visible in historical filters. Deleted entries disappear from balances, reports and exports while their request keys stay reserved.


## Phase 4 decisions

- Use the profile’s current zone for today and reminder time. Existing check-in dates remain calendar dates. The first week or month may start before creation, but only days from creation are eligible.
- Pause dates are inclusive. Resume dates are exclusive. A partially active week or month stays eligible. An already completed period stays credited. Excluded periods neither extend nor break streaks. An uncompleted final period is excluded on archive.
- An unfinished current period counts toward the completion denominator. It breaks the current run only after closing. Rate is rounded to one decimal. No eligible periods display a dash.
- A streak challenge is achieved when the longest run reaches its target. Changing the target uses the existing history. Undoing a check-in can change achievement. The summary counts achievements among active habits.
- Matching ledger rows must be created after habit creation, within the applicable dates, and outside pauses. The EXPENSE and INCOME rules accept any entry of their type. TRANSFER checks the destination and amount per transfer. Editing or removing a ledger row can revise past linked history, even for archived habits. A manual entry wins over a linked entry. Undoing the manual entry reveals any qualifying transaction.
- Reminders become due when the selected local time is reached on an active day. They remain due until completion or a period change. This phase provides in-app reminders only. Phase 8 also stores notification history.

## Phase 5 decisions

- Reached goals still reserve funds. Overfunding is allowed within available funds. The progress bar stops at 100%. The numeric label can exceed 100% and stays at or below 99.99% before completion.
- Archiving releases reservations and preserves final progress and history. Contributions and withdrawals leave ledger income, expenses and balances unchanged.
- A single qualifying contribution to any goal counts for a GOAL habit. A withdrawal or archive preserves that event. A manual completion takes priority for the same period.
## Phase 6 wealth rules

Use account balances including reservations once. A standalone asset cannot use a bank or cash category or an existing account name. Distinct names for the same real holding require manual reconciliation. Asset entry records a valuation only. Users must keep transactions and balances current independently.

Zero is a valid valuation. Archive excludes the item from today's totals and retains history. Use the last available observation in the previous calendar month for monthly change. Omit percentages for a nonpositive baseline. Positive category amounts are divided by their group total. Investments include fixed deposits, mutual funds, stocks, gold and real estate. Category percentages round independently to two decimals.

Creating assets or liabilities locks currency even after archive. Empty profiles without financial balances have no snapshots. Historical gaps during downtime remain empty.

## Phase 7 dashboard

- Monthly savings equal income less expenses, including negative results. The rate is unavailable when income is zero. Transfers can appear in recent activity and are excluded from both totals.
- Available cash sums balances after goal reservations. Net worth includes the entire account balance once. Total investments include fixed deposits, mutual funds, stocks, gold and real estate.
- Selected-month insights use recorded spending and compare against the full previous month when both have expenses. A partial current month can change. The monthly savings target applies to the current month only. Other observations use current streaks, open goal progress, overdue dates and the last prior-month wealth snapshot.
- Habits count completion in the active day, week or month. Only eligible days of currently active daily habits contribute to the calendar. Pending tasks appear first, prioritizing reminders. Active goals exclude reached and archived goals and sort by deadline.


## Phase 8 KPI definitions

- Registered members include all USER accounts, including suspended members. ADMIN accounts are excluded. Active and suspended account counts use current status. New registrations count current members by UTC creation month.
- Daily and monthly active members are distinct members with recorded actions in the UTC day or calendar month. Financial writes, habit actions, profile changes, password changes and feedback submissions count. Registration, login, status changes, administrative review, page views and background work do not count.
- Engagement is monthly active members divided by members registered through that month, times 100. The latest period is month to date. Reports use the current membership role, so later role changes can affect earlier counts.
- Monthly transactions count creation events, including transfers and subsequently removed entries. Edits and deletions do not count as new submissions.
- Active habits count ACTIVE habits. For each active habit, divide completed periods by eligible periods from start through the local current period. Exclude fully paused periods without an event. Average valid ratios with equal weight.
- Goals count non-archived goals. Completed goals have saved at least the target. Average goal funding is the mean of saved divided by target capped at 100% per goal. Rates with no denominator display a dash.
- Open requests count PENDING and IN_PROGRESS feedback and complaints across the queue.

## Notification rules

- Notifications must be enabled for new messages. Habit and deadline alerts also require reminders. Prior messages remain readable when preferences change. Scheduled processing evaluates the latest state, so an eligible alert may arrive after re-enabling notifications.
- An active habit can receive one reminder per due, unfinished period. A challenge receives one notice per challenge ID and target when a qualifying streak has occurred.
- Goals trigger the highest observed 25%, 50% or 75% milestone, one completion per goal and one reminder per deadline within seven local days including today. A withdrawal does not resend a lower milestone after a higher one. The scheduler can miss short-lived changes between scans.
- A previous calendar month with income or expenses produces a summary. Current expenses above a positive spending limit trigger one alert per month. With zero configured, expenses must exceed 125% of a positive previous-month total. Transfers are excluded. Published notices preserve the amounts seen at delivery.
- Account notices cover registration, password change, suspension, activation and feedback status changes. Notices are in-app only.
