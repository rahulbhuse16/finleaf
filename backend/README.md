# Service

Follow the [setup guide](../README.md) for the database, environment and executable JAR. Use `mvn compile` for compilation only. Spring defaults to prod. Select local explicitly for development.

JWT_SECRET must encode 32 random bytes in Base64. The two expiration variables use seconds. WebSecurity enforces route permissions. RequestGuard checks the exact origin and custom header on writes. IdentityService defines transaction boundaries, Accounts performs JPA locking and IdentityStore uses JDBC for projections and atomic rotation within those transactions. Add migrations under src/main/resources/db/migration and qualify future domain objects with tracker. Keep schema changes out of Hibernate.
