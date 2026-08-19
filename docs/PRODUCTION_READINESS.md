# Production readiness

## Code gate

- [x] Strict TypeScript, formatting, lint, unit/integration tests, migration verification, and production build.
- [x] Server-side authentication, role/membership/ownership checks, same-origin mutation checks, private uploads, and audited grade changes.
- [x] Database-backed rate limits for authentication, sensitive mutations, uploads, downloads, exports, notification sync, and telemetry.
- [x] CSP, HSTS, clickjacking, MIME-sniffing, referrer, opener/resource, permissions, and API no-store headers.
- [x] Accessible error boundaries, health endpoint, sanitized error reporting, Web Vitals, skip navigation, reduced motion, and mobile E2E coverage.
- [x] Backup/recovery, monitoring, accessibility, performance, incident, security, testing, and deployment runbooks.

## External release gate

- [ ] Production Supabase project, pooled/direct database URLs, email verification, SMTP, redirect allowlist, and first administrator are configured.
- [ ] Migration `0006_steady_micromacro.sql` and the complete earlier history are applied using `DIRECT_URL`; pre-migration backup evidence is recorded.
- [ ] Private R2 bucket, exact-origin CORS, least-privilege token, retention/backup policy, and recovery copy are configured.
- [ ] All Vercel production variables are present, encrypted, scoped correctly, and absent from client bundles/logs.
- [ ] Vercel Firewall/WAF baseline and platform rate-limit rule are reviewed. Vercel documents WAF rate limiting on all plans: <https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting>.
- [ ] Uptime monitoring, Runtime Logs/Observability, Web Vitals dashboard, alert recipients, and support owner are active.
- [ ] Credentialed E2E passes on the production candidate for an approved student and teacher; anonymous and cross-student denial checks pass.
- [ ] NVDA/TalkBack, keyboard, 200% zoom, current Android, older available Android, and mobile-network checks are recorded.
- [ ] No unresolved high-severity security, accessibility, privacy, or data-integrity finding remains.
- [ ] Administrator approves the pilot launch and rollback/incident contacts.

Production is not approved until every external checkbox has dated evidence and an owner.
