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
