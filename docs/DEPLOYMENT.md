# Phase 9 deployment

The [Vercel frontend](https://finleaf-habits.vercel.app) is published on Hobby. Render hosts finleaf-habits-api and finleaf-habits-db on Free in Singapore. See [implementation progress](IMPLEMENTATION_PROGRESS.md) for verification status. The database expires on **January 21, 2027**. The owner retained the default external IP rule (0.0.0.0/0), so password authentication is reachable from any IP. The API uses the internal hostname. Use disposable data only. No local database or credentials were uploaded.

## Free deployment using the existing repository

1. Check the [free resource limits](https://render.com/docs/free) before provisioning. Use a workspace with free capacity and no paid overages. Free PostgreSQL expires after 30 days. Arrange an export before expiration. Free web services sleep after 15 minutes of inactivity, so reminders can be delayed and the first request may need a retry. Use disposable data for this deployment.
2. Create a Free PostgreSQL 17 database and Free Docker web service in the same region. For new instances, prefer private networking with external access disabled. Select the public repository https://github.com/rahulbhuse16/finleaf.git and main, with automatic deployment disabled. The reviewed backend revision is 7a78347d60429e67785629751651de73c575ca60. Check the revision before deploying. Set root directory to backend, Docker context to . and Dockerfile path to ./Dockerfile. Use /actuator/health for health checks.
3. Set SPRING_PROFILES_ACTIVE=prod, FRONTEND_URL=https://finleaf-habits.vercel.app and JAVA_TOOL_OPTIONS=-XX:MaxRAMPercentage=48 -XX:ActiveProcessorCount=1 -Xss512k. Supply DB_URL in the form jdbc:postgresql://PRIVATE_HOST:5432/DATABASE using the internal hostname and database name. Set DB_USERNAME, DB_PASSWORD and JWT_SECRET in Render. Leave PORT under provider control. Never use a raw postgres:// URI for JDBC.
4. Confirm Flyway reached V7, health returns UP and the HTTPS hostname belongs to this service. The two [external rewrites](https://vercel.com/docs/routing/rewrites) in frontend/vercel.json precede the page rule. For a different deployment, replace the hostname in both rules before publishing. Leave VITE_API_BASE_URL unset. This keeps the refresh cookie on the frontend origin. Do not cache private responses.

~~~json
[
  { "source": "/api/v1/:path*", "destination": "https://finleaf-habits-api.onrender.com/api/v1/:path*" },
  { "source": "/actuator/health", "destination": "https://finleaf-habits-api.onrender.com/actuator/health" }
]
~~~

5. In frontend run npm ci and npm run build. Publish only dist and vercel.json from a clean staging directory with outputDirectory set to dist in the staged configuration. Use the existing finleaf-habits Hobby project. Keep the GitHub repository unchanged.
6. Check the Vercel health route, then registration, login, reload, logout and protected redirects using a disposable account. Verify cookie flags and authorization through the proxy. If these checks fail, roll back to the previous static deployment and investigate before accepting data.

## Alternative deployment with sibling domains
Use HTTPS sibling hosts on one registrable domain, for example app.example.com and api.example.com. Unrelated default Vercel and Render domains do not support this SameSite=Strict flow. Use an exact frontend origin without a trailing slash. Do not expose the container over public HTTP.

Store JWT_SECRET as Base64 of 32 cryptographically random bytes in the hosting secret manager. Share the same secret across replicas. JWT_ACCESS_TOKEN_EXPIRATION defaults to 600 seconds (allowed 30–900). JWT_REFRESH_TOKEN_EXPIRATION defaults to 1209600 seconds and must exceed the access lifetime and stay within 30 days. Key rotation invalidates access JWTs. Revoke refresh rows too when invalidating all sessions.

The local rate limiter keys on the servlet peer IP and runs per process. At a reverse proxy, configure trusted client-address handling and edge limits so users do not share a single quota. Never accept untrusted forwarding headers. Review data retention for expired session and activity rows before public launch.

1. Provision an empty managed PostgreSQL 17 database and dedicated role with schema creation and history-table privileges. Enable backups and configure database TLS with provider certificate verification.
2. Create a Render Docker service with backend as its root and Dockerfile as the build file. The multi-stage build produces a Java 21 JAR and runs under UID 10001. Configure SPRING_PROFILES_ACTIVE=prod, DB_URL as a JDBC PostgreSQL URL with verified TLS, DB_USERNAME, DB_PASSWORD and FRONTEND_URL as a single HTTPS origin without a trailing slash. Store secrets in the host environment. PORT overrides SERVER_PORT.
3. Require HTTPS at the public ingress and keep the HTTP container port private. Set the health path to /actuator/health. Verify the database migration log and check that production documentation is inaccessible.
4. Set the Vercel root to frontend, install with npm ci, build with npm run build and publish dist. Set VITE_API_BASE_URL to the HTTPS backend origin before building. vercel.json supports direct SPA links. Update FRONTEND_URL on Render to match the final Vercel origin and restart.
5. Verify protected redirects, initial registration, cookie flags, reload, profile edits and logout in a staging browser. Confirm access to a private endpoint fails after logout. Review logs without exposing credentials.

Flyway validates checksums and applies pending versions at startup before Hibernate validation. Never edit an applied migration. Back up before changes and roll forward with a new migration. If a release fails, restore a compatible application version and use a verified backup when schema recovery is necessary.


Before deploying V3, back up the database and check that the migration role may create tables, views, functions and triggers in tracker. Do not configure DEMO_OWNER on hosted services. Verify that the ingress permits PATCH, DELETE, the Idempotency-Key header and credentialed preflight from the configured origin. Set a suitable CSV request timeout and avoid logging authorization headers, request bodies or financial search terms.


For V4, allow the migration role to create the habit tables, period function and event view. Keep DEMO_HABITS unset outside local development. Confirm that the JVM and PostgreSQL installations have current IANA zone data and share the zones offered to users. Check scheduler logs and verify a reminder on an active profile. Allow up to the scheduler and browser refresh intervals before it appears.

For V5, back up PostgreSQL and use the migration owner with rights to rename the existing habit event view, alter habit constraints and create the goal tables, indexes and views. Keep DEMO_OWNER unset. Retire earlier API instances before accepting new writes so all ledger operations enforce reservations.

For V6, back up the database, drain older writers and allow the migration owner to create tables, views and the capture_wealth SQL function in tracker. Keep JVM and PostgreSQL time zone data aligned. Verify scheduled execution and recent snapshot dates after rollout. The default check interval is 900000 milliseconds, configurable via wealth.interval-ms. Concurrent scheduler runs use the daily primary key with conflict handling. Keep DEMO_OWNER unset in production.

Phase 7 uses the existing V6 schema. Roll out the dashboard API before publishing the new frontend bundle. Preserve query parameters on direct navigation and keep authenticated summaries out of shared caches.

## Phase 8 rollout

Back up PostgreSQL before V7. Allow the migration owner to create tables, indexes, views, a trigger and a PL/pgSQL function in tracker. Deploy the API before the updated frontend. Check scheduler logs and query times for the habit period view as usage grows. ALERTS_INTERVAL_MS overrides the default 60000 ms delay. Existing eligible records can generate a first set of messages. Define retention for user-submitted messages and notification history before public use.

## Administrator provisioning

Only an authorized database operator should grant ADMIN. Use a dedicated, verified account controlled by the intended operator. Confirm ownership independently and match both its UUID and normalized email. Public sign-up alone does not verify email ownership. Never promote an unknown registration based only on an email address.

In an authorized psql session on the intended database, set the two variables and review the account before changing it. Replace the placeholders with the verified identifiers.

~~~sql
\set member_id 'VERIFIED_UUID'
\set member_email 'verified-address@example.invalid'
BEGIN;
SELECT id,email,role,status FROM tracker.users
WHERE id=:'member_id'::uuid AND email=:'member_email' FOR UPDATE;
~~~

If the record is absent, unexpected, suspended or already privileged, roll back. For one verified active USER, revoke its existing sessions and update the role in the same transaction.

~~~sql
UPDATE tracker.refresh_tokens SET revoked_at=now()
WHERE user_id=:'member_id'::uuid AND revoked_at IS NULL;
UPDATE tracker.users SET role='ADMIN',updated_at=now()
WHERE id=:'member_id'::uuid AND email=:'member_email'
  AND status='ACTIVE' AND role='USER' RETURNING id,role;
~~~

Commit only when the returned row matches the intended account. Otherwise roll back. Record the operator and approval in the deployment audit trail. Sign in again and open /admin. To remove privileged access, have the database operator revoke sessions and restore USER for the independently verified administrator in a transaction. Never include administrator credentials in repository files or a browser bundle.
