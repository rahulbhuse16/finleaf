# Browser client

Run `npm ci` and `npm run dev` here. See the [setup guide](../README.md) for origins. Only public values belong in Vite variables. Use `npm run typecheck` for type checking and `npm run build` for dist. Node invokes the local binaries directly for Windows paths containing an ampersand.

App provides routing and query caching. AuthProvider subscribes to the in-memory session and restores it on page load. Session changes evict cached account data. Use the shared api instance for authenticated requests. The register and login pages and settings load on demand. The shell owns navigation and status. Edit src/app/router/sections.ts to revise preview destinations. The dashboard feature owns the overview. Inter is served locally.
