# Security

## Baseline controls

- Server-side sessions, role policies, enrollment checks, and account-state checks
- Zod validation at every trust boundary
- CSRF-safe Server Actions/mutations and strict origin handling
- Private R2, short-lived signed URLs, UUID keys, type allowlists, and quotas
- Supabase provider rate limits for Phase 2 auth; application rate limiting is added before upload and production mutation phases
- Database transactions and idempotency for submissions and notifications
- Security headers, soft deletion, least-privilege credentials, and audit logging

Secrets never use `NEXT_PUBLIC_`, enter browser bundles, or appear in logs. Logs exclude passwords, tokens, R2 credentials, signed URLs, private file contents, and full submissions.

Audit events include role changes, course creation, schedule changes, assignment publication, submission creation/replacement, grade changes, document upload/delete/restore, and semester archival. Audit history is append-only to normal roles.

Phase 2 emits authentication and role/account changes as structured server logs without passwords, tokens, or service credentials. Phase 3 persists the same event contract transactionally in PostgreSQL. Protected HTML is network-only in the service worker so a signed-out or different device user cannot recover a previous session's class pages from the PWA cache.

## Threat focus

Phase reviews explicitly cover horizontal student access, client clock manipulation, path/object-key injection, MIME spoofing, quota races, duplicate completion, role escalation, stale signed URLs, and cross-section data leakage.
