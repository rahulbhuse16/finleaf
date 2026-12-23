# Financial Habit Builder & Wealth Growth Tracker

Phase 9 integrates the ledger, habits, goals, wealth, reports, notifications and administration. Open [Finleaf](https://finleaf-habits.vercel.app/) or follow the local setup below. The free hosted database expires January 21, 2027. Use disposable data only. After inactivity, allow a few minutes for startup and retry if needed. See [deployment](docs/DEPLOYMENT.md) for release steps. Use a disposable account for local evaluation. No default credentials are included.

## Local setup

Install JDK 21, Maven 3.9.x, Node 22.12+ or 20.19+, npm and PostgreSQL 17. Use PowerShell 7 from this project directory. Quote the folder name when changing into it because it contains an ampersand.

### Database

Run once with a local PostgreSQL administrator. Choose a unique password for the application role when prompted. Alternatively supply a dedicated empty database and its owner.

```powershell
createuser -U postgres --pwprompt tracker_app
createdb -U postgres --owner=tracker_app financial_tracker
```

### Backend

Spring reads process environment variables. The example file documents their names and is not loaded automatically.

```powershell
Set-Location backend
$env:SPRING_PROFILES_ACTIVE = 'local'
$env:DB_USERNAME = 'tracker_app'
$env:DB_PASSWORD = Read-Host 'Database password' -MaskInput
$env:DB_URL = 'jdbc:postgresql://localhost:5432/financial_tracker'
$env:FRONTEND_URL = 'http://localhost:5173'
$env:SERVER_PORT = '8080'
$env:JWT_SECRET = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
mvn -B -ntp compile jar:jar spring-boot:repackage
java -jar target/financial-tracker-0.8.0.jar
```

Open [health](http://localhost:8080/actuator/health) and look for UP. Flyway runs during startup. If startup fails, check database ownership, credentials and port availability. Leave the terminal running.

### Frontend

Open another terminal at the project root. If .env.local exists, edit it instead of copying.

```powershell
Set-Location frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Open [Create an account](http://localhost:5173/register) or [Sign in](http://localhost:5173/login). Use the account menu for settings and logout. The local example generates a new signing key each time you run the setup commands. Keep a stable secret in production. See [session deployment requirements](docs/DEPLOYMENT.md) and [API details](docs/API_DOCUMENTATION.md).

Use localhost consistently for CORS and same-site cookies. Do not mix 127.0.0.1 and localhost. If ports change, update both origins and restart. Stop each process with Ctrl+C. Run `npm run build` in frontend for strict type checking and bundling. Supply VITE_API_BASE_URL before building for production.

## Documentation

[Progress](docs/IMPLEMENTATION_PROGRESS.md) · [Requirements](docs/PRD.md) · [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE_DESIGN.md) · [Accounting](docs/BUSINESS_RULES.md) · [API](docs/API_DOCUMENTATION.md) · [Deployment](docs/DEPLOYMENT.md)


## Using the ledger

After sign-in, open [Transactions](http://localhost:5173/transactions). Select the currency in Settings before adding an account. Enter the opening balance immediately before your earliest recorded activity. Use positive amounts. Choose Transfer for an internal movement. Click a balance to correct its opening value. Corrections apply across all dates.

The page opens on the current month in the profile time zone. Search and filters update both the report totals and the table. Current account balances always cover the complete ledger. Clear both custom dates for all history. Export CSV uses every matching row, including other pages.

## Optional development example

Only use this with a disposable local database. Register a fresh INR profile and read its UUID from the authenticated GET /api/v1/users/me response or the tracker.users table. With the same local environment as above, restart the JAR once with this extra argument, replacing the placeholder with that UUID.

```powershell
java -jar target/financial-tracker-0.8.0.jar --demo.owner=YOUR_LOCAL_USER_UUID
```

The local-only runner requires an active USER with no currency lock and untouched default categories. It creates a bank account, cash wallet, two income entries, seven expenses and one transfer in the current month. Expected totals are ₹77,000 income, ₹31,999 expenses and ₹45,001 net flow. It reserves ₹30,000 for Emergency fund and ₹13,000 for Holiday fund after a ₹2,000 withdrawal. That leaves ₹44,801 available. The example also adds ₹2,35,000 in standalone holdings and ₹98,500 in debts. With bank and cash included, assets total ₹3,22,801 and net worth is ₹2,24,301. Later starts skip profiles with financial records. Omit this argument for normal operation. The prod profile excludes the runner.


## Tracking a habit

Open [Financial Habits](http://localhost:5173/habits) after signing in. Choose New habit and a frequency. Pick a manual check-in, a new income or expense entry, a minimum transfer to an existing account or a minimum contribution to any goal. The transfer rule requires a single qualifying transfer. Frequency and linking stay fixed so prior periods retain their meaning.

Set an optional streak challenge and local reminder time. Enable both notification preferences in Settings. Finleaf displays reminders in the signed-in app. It does not send email or push notifications. In History select a period to inspect its source, add a missing manual check-in or undo a manual check-in. Edit linked records in Transactions.

### Optional local habit examples

On a disposable local profile with no habits, use its UUID and the same environment as above. Restart the backend from its directory with the following argument.

```powershell
java -jar target/financial-tracker-0.8.0.jar --demo.habits=YOUR_LOCAL_USER_UUID
```

This creates a 42-day expense journal with a three-day pause, nine weekly periods and seven monthly periods. The runner skips profiles with any habits and is disabled in prod. Omit both demo arguments for ordinary startup. These records are examples for development only.

## Saving toward a goal

Choose your currency in Settings before creating an account, a goal or a contribution-linked habit. Open [Savings Goals](http://localhost:5173/goals), choose New goal and enter a name, target and deadline. Contribute from an account with available funds. History shows which accounts back the goal. Withdraw from the same account to release funds before spending them in Transactions.

Reached goals stay reserved. Raising the target or withdrawing below it reopens the goal. Archiving permanently closes it and releases all reservations. History remains under Archived.

## Tracking wealth

Open [Wealth Analytics](http://localhost:5173/wealth). Bank savings and cash come from Transactions. Use Add asset for a separate holding and Add liability for a debt. Select the currency in Settings before your first financial record. Never include an investment in both a bank balance and a separate holding. Values are manual and do not initiate transfers, purchases or trades.

Use Update value to record a new asset value. Edit a liability to update its outstanding balance. Use History to see earlier amounts and Archived only to review closed records. The trend shows 30 days, 12 months or 10 years. Open View snapshot values for exact amounts. Allocation switches between assets, investments and liabilities. A new profile has no historic trend until observations accumulate.


## Using the financial dashboard

Open [Overview](http://localhost:5173/dashboard) after signing in. The month picker controls income, expenses, savings, savings rate, spending categories and recent transactions. The cash flow chart covers six months ending with your selection. Open Monthly amounts for exact values. View all in Recent transactions opens the same month in Transactions.

Current balances, the wealth trend, active goals and today’s habits stay current. Total savings means monthly income less expenses. Available cash excludes amounts reserved for goals. The calendar covers the last 14 days of active daily habits. Each financial insight links to the relevant section.

For a disposable development profile, run the optional ledger example first, followed by the habit example. The default sample month shows ₹45,001 savings and a 58.44% savings rate. Sample amounts come from the database.


## Notifications and support

Open the bell in the header to read recent notices, mark individual messages read or mark all read. In [Settings](http://localhost:5173/settings), enable notifications and reminders for habit and deadline notices. A positive spending limit is in your profile currency. Zero enables a comparison with the previous month when it has expenses. The service delivers messages inside the app only.

Use Feedback and complaints in Settings to send a subject and message to the administrator. Leave out confidential information. My requests shows the current status. The inbox also receives updates when notifications are enabled.

## Admin access

The [Admin Panel](http://localhost:5173/admin) requires a separately provisioned ADMIN. Registration always creates a USER. There is no built-in administrator password. The database operator can follow [the provisioning procedure](docs/DEPLOYMENT.md#administrator-provisioning) for an authorized account. After signing in, use Overview for usage metrics and CSV export, Members for search and account access, and Feedback for the support queue. KPI definitions are in [Business rules](docs/BUSINESS_RULES.md#admin-metrics).
