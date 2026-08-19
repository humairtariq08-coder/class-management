# Performance

## Implemented safeguards

- Server Components keep academic reads and private data off the client bundle; interactive client boundaries are limited to forms, navigation state, uploads, theme, and telemetry.
- Protected routes render dynamically and are not publicly cached. Static icons, the manifest, and application bundles retain normal immutable caching.
- Long assignment, announcement, resource, and submission lists use `content-visibility` as progressive enhancement; unsupported older browsers ignore it safely.
- Upload bytes travel directly from the browser to private R2 using short-lived signed URLs, avoiding Vercel function payload and duration costs.
- Independent database reads use parallel promises where safe, and database indexes cover academic scope, deadlines, notifications, receipts, and rate-limit expiry.
- Field Core Web Vitals are recorded as structured events. Vercel Speed Insights can be enabled for dashboard aggregation: <https://vercel.com/docs/speed-insights>.

## Release budget

- Mobile p75: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 on representative production traffic.
- No horizontal overflow at the Android profile width.
- Critical server mutation p95 ≤ 2 s excluding the direct R2 transfer itself.
- Initial route JavaScript and function duration must be reviewed after each dependency or large client-component change.

Run Lighthouse against the production HTTPS origin in a clean mobile profile, but treat field Web Vitals and physical-device results as authoritative for the class pilot.
