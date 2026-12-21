# Deployment plan

No live deployment has been performed. These instructions cover Phase 7.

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
