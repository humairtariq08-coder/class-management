# Testing

## Quality gates

Every phase runs formatting, strict TypeScript, ESLint, Vitest, and a production build. Feature phases add focused integration and Playwright flows. Failures are fixed before the phase gate.

Unit coverage will include deadline/late rules, version limits, roles, membership, file validation, quotas, object keys, notification deduplication, and schedule exception resolution. Integration coverage follows registration, enrollment, assignment creation, direct upload signing/completion, submission replacement, grading, notification creation, and access denials.

## Android compatibility matrix

Android version alone is not a reliable browser capability signal because Chrome and Android System WebView update separately. ClassSync therefore uses feature detection and progressive enhancement. Next.js 16 officially supports Chrome 111+ by default; ClassSync additionally compiles toward Chrome 80+ as a best-effort compatibility target for older Android devices, without claiming unsupported browser engines are fully certified.

- Automated: current Chromium desktop plus Playwright Pixel 5/mobile viewport on each feature phase.
- Physical/browser pilot: one current Android device, one older Android device available to the class, Chrome, and the device WebView where applicable.
- Core browser experience: responsive pages, readable content, forms, downloads, and navigation must not depend on install APIs.
- Enhanced experience: installation, service worker, offline shell, safe-area behavior, and notifications are enabled only when supported.
- Unsupported ancient stock browsers receive usable server-rendered content where their TLS/JavaScript support permits; PWA installation/offline support is not falsely promised.

Phase 1 adds viewport and interaction checks at 320, 360, 390, 768, and desktop widths. Phase 7 records the final tested OS/browser versions and accessibility/performance results.

## Phase 1 coverage

- Schedule resolution tests cover room changes, cancellations, extra classes, source-record immutability, and next-class selection.
- Dashboard rendering verifies the seeded student experience and key academic landmarks.
- Environment validation retains its Phase 0 coverage.
- Every read-only route is included in the production-build and HTTP smoke-test gate.
- Playwright profiles are ready for desktop Chromium and Pixel 5-sized Chrome. Physical-device results are intentionally not claimed until those devices are tested.

## Phase 2 coverage

- Authorization policy tests cover pending/unverified accounts, section membership, course enrollment, teaching assignments, administrator bypass, and denial of student access to CR, teacher, and admin workspaces.
- Metadata tests prove that roles and memberships in client-editable `user_metadata` are ignored.
- Auth validation tests cover email normalization, password requirements, and rejection of unknown role values.
- Anonymous HTTP smoke tests verify redirects from academic routes, course details, profile, and every role workspace to `/login`.
- The production build verifies all auth pages, confirmation/callback handlers, protected dynamic routes, and the Next.js 16 session-refresh proxy.
- Live email delivery, recovery, and administrator updates require a configured Supabase project and are not claimed by credential-free local tests.

## Phase 3 coverage

- `pnpm db:verify` applies the full migration history to a new PGlite database, loads the idempotent realistic seed, closes/reopens the database, and confirms course and assignment counts persist.
- Database integration checks prove registration-number uniqueness, role-constrained academic membership, section/course content authority, and grade upper bounds.
- Drizzle's migration-history check detects snapshot or journal drift.
- Management actions validate untrusted form data, re-authenticate the actor, enforce administrator/CR/teacher scope in server services, use soft archival, and append audit records.
- Live Supabase pooler/direct connection behavior remains an environment-specific release check because no cloud credentials are stored in the repository.

## Phase 4 coverage

- Storage policy tests cover extension and MIME allowlists, executable and disguised-file rejection, 50 MB resource limits, PDF/ZIP/image/text signatures, filename normalization, quota warning thresholds, and UUID-only object keys.
- Database verification includes the unique resource/document constraint used for idempotent completion.
- Presign and completion route handlers require a same-origin request, an active authenticated account, configured private services, and server-side course authorization.
- Completion verifies R2 metadata and a bounded signature range before publishing metadata; interrupted uploads remain recoverable lifecycle records.
- A live R2 upload/download requires private Cloudflare credentials and bucket CORS, so credential-free tests do not claim an external object transfer.

## Phase 5 coverage

- Submission policy tests cover server-time publication/deadline/late windows, replacement permission, version limits, assignment-specific formats, per-file size, multi-file permission, and resulting states.
- Object-key tests bind every submission file to its semester, course, assignment, student, submission, version, and document UUID.
- Database verification applies the Phase 5 migration and proves that one document cannot be claimed by two submission versions.
- Presign and completion services recheck active enrollment and all assignment rules. Completion serializes each student, verifies every R2 object, and writes the receipt/version, document links, active submission, and audit event atomically.
- Repeating the same completion returns the existing receipt; a competing attempt cannot create the same version. Receipt and download authorization allow the owning student, assigned teacher, or administrator, never another student.
- CSV export is teacher/admin authorized and excludes file contents and signed URLs. External R2 behavior remains a credentialed deployment check.

## Phase 6 coverage

- Grading validation requires whole-number marks for publication and feedback for returned submissions.
- Integration tests prove that only the assigned active teacher with `can_grade` permission can grade a course submission; another teacher and the student are denied.
- Grade writes lock the submission, enforce the assignment maximum, publish only the owner-scoped DTO, append a `GRADE_CHANGED` audit event, and create one student notification. Retrying an unchanged grade is a no-op.
- Returned submissions expose teacher feedback without exposing a mark. Published marks appear only in the owning student's assignment query.
- Reminder tests cover the 72-hour and 24-hour windows, recipient/event deduplication, all-unread counting, mark-all-read behavior, and durable announcement reads.
- Notification-producing academic, storage, and submission services write recipient-scoped records in the same transaction as the triggering change. Background push/email delivery remains outside Phase 6.

## Phase 7 coverage

- Rate-limit integration tests apply the real migration and prove fixed-window counting, blocking, reset behavior, and one-way identifier hashing. Database verification enforces positive counters.
- Security-header tests verify CSP framing/object restrictions, HTTPS upgrade, HSTS, MIME protection, and the narrow Supabase/R2 connection allowlist.
- Playwright runs every credential-free readiness check in desktop Chromium and an Android-sized Chrome profile: protected redirect, labeled/keyboard sign-in, horizontal reflow, offline safety, health, and response headers.
- Set `E2E_USER_EMAIL` and `E2E_USER_PASSWORD` only in the secure CI/deployment environment to enable the approved-student protected coursework check. Never store these values in repository files.
- Next.js request instrumentation, global/route error boundaries, health, client error reports, and Web Vitals use sanitized structured records suitable for Vercel Runtime Logs.
- Physical Android, TalkBack/NVDA, production Lighthouse/field metrics, provider configuration, and backup restoration remain release-evidence checks because they cannot be certified by credential-free local tests.
