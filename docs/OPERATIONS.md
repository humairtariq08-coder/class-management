# Monitoring and operations

## Signals

- `/api/health` returns application/database health without credentials, identifiers, connection strings, or table details. Configure an external HTTPS uptime check every five minutes.
- Next.js request instrumentation emits `classsync.server_error` records for uncaught render, action, route, and proxy failures.
- Error boundaries emit rate-limited `classsync.client_error` records containing only error type, digest, and pathname.
- Core Web Vitals emit rate-limited `classsync.web_vital` records without user identity or page content.
- Vercel Runtime Logs and Observability expose function errors, duration, external calls, and traffic. Current platform guidance: <https://vercel.com/docs/observability> and <https://vercel.com/docs/logs/runtime>.

## Alert thresholds

- Page immediately: health endpoint fails three consecutive checks; database is unavailable; authentication is unavailable during an active deadline; submission completion error rate exceeds 2% for five minutes.
- Investigate within one hour: overall 5xx rate exceeds 1% for ten minutes; p95 mutation latency exceeds two seconds; rate-limit rejections spike above the expected classroom baseline.
- Performance regression: 75th-percentile mobile LCP above 2.5 seconds, INP above 200 ms, or CLS above 0.1 for a sustained daily sample.

## Triage

1. Confirm the affected environment and start time in Vercel Observability.
2. Check `/api/health`, Supabase status, Cloudflare status, and the most recent deployment.
3. Search logs by the structured event name and error digest. Never ask users to send passwords, tokens, signed URLs, or submission files.
4. If a new deployment caused the incident, roll back application code through Vercel. Database rollback is always a reviewed forward migration.
5. For data corruption or loss, follow [Backup and recovery](BACKUP_RECOVERY.md).
6. Record impact, timeline, mitigation, root cause, and follow-up owner.

## Routine operations

- Daily during deadlines: health, 5xx errors, failed uploads, submission completion failures, and database capacity.
- Weekly: dependency/security updates, rate-limit trends, slow queries, R2 quota/usage, and backup evidence.
- Monthly: restore evidence, inactive accounts, administrator list, R2 tokens, Supabase service keys, and Vercel team access.
- After every deployment: health check, anonymous denial, test login, upload/download, submission receipt, grading, notification, and mobile smoke test.
