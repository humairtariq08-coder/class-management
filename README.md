# ClassSync

**Your class, finally organized.**

ClassSync is a mobile-first Progressive Web App that gives one BSCS fifth-semester section an authoritative place for schedules, syllabi, assignments, submissions, resources, and class updates.

## Current phase

Phase 7 — Production hardening. ClassSync now includes cross-instance rate limits, a production content-security policy, sanitized request/client error reporting, health and Web Vitals monitoring, desktop/Android E2E coverage, and complete backup, accessibility, performance, incident, deployment, and launch-readiness runbooks.

## Stack

- Next.js 16.3 App Router, React 19.2, strict TypeScript 5.9
- Tailwind CSS 4 and shadcn/ui conventions
- Supabase Auth and PostgreSQL, accessed with Drizzle ORM
- Private Cloudflare R2 for files; PostgreSQL for file metadata
- React Hook Form and Zod
- Vitest, React Testing Library, and Playwright
- pnpm and Vercel

See [Architecture](docs/ARCHITECTURE.md) for boundaries and decisions.

## Local setup

Requirements: Node.js 22.13 or newer and pnpm 11.21.

```bash
pnpm install
copy .env.example .env.local
pnpm dev
```

Open `http://localhost:3000`. The project still builds without live cloud credentials, but protected routes correctly remain locked until Supabase Auth is configured.

## Environment

Copy `.env.example` to `.env.local` and fill values from the relevant services. Variables containing service-role, database, or R2 credentials are server-only and must never use the `NEXT_PUBLIC_` prefix. See [Deployment](docs/DEPLOYMENT.md) and [Storage](docs/STORAGE.md).

## Quality commands

```bash
pnpm format:check
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Playwright is configured for desktop Chromium and an Android-sized Chrome profile. Install the browser binary before running browser-level tests:

```bash
pnpm exec playwright install chromium
pnpm test:e2e
```

## Database

The normalized PostgreSQL schema and release workflow are documented in [Database](docs/DATABASE.md). Use the pooled connection at runtime and the direct connection only for controlled migrations:

```bash
pnpm db:generate
pnpm db:check
pnpm db:migrate
pnpm db:seed
pnpm db:verify
```

No migration is applied automatically and destructive migrations require explicit approval. The credential-free verifier proves clean migration, database restart persistence, and critical constraints. See [Local seed](docs/LOCAL_SEED.md).

## Supabase configuration

Create a Supabase project, enable email/password authentication with email verification, and provide the project URL, publishable key (or legacy anon key), service-role key, pooled `DATABASE_URL`, and direct `DIRECT_URL`. Add the local and deployed `/auth/callback` URLs to Supabase's redirect allowlist. Authorization uses trusted `app_metadata`, never client-editable registration fields. See [Authorization](docs/AUTHORIZATION.md) for the bootstrap administrator metadata.

## R2 configuration

Create a private bucket (recommended name: `classsync-private`), configure an API token scoped only to that bucket, and add its account, endpoint, and credentials to server environment variables. Do not add a public bucket domain. See [Storage](docs/STORAGE.md).

## Deployment

The production target is Vercel. Connect the repository, add environment variables to the appropriate environments, run migrations as a controlled release step from Phase 3 onward, and deploy with the build command `pnpm build`. Full instructions are in [Deployment](docs/DEPLOYMENT.md).

## Android and PWA compatibility

ClassSync uses progressive enhancement. Core pages remain usable when install, service-worker, or newer browser APIs are unavailable. The browser build targets Chrome 80+ as a best-effort floor for older Android devices; Next.js officially supports Chrome 111+. Installability and offline behavior still require browser support, so ancient Android stock browsers cannot provide PWA features. The tested matrix is maintained in [Testing](docs/TESTING.md), and compatibility is never inferred solely from an Android version number.

## Known limitations

- Some Phase 1 presentation routes retain their read-only demonstration data until their feature-specific persistence wiring is expanded; resource, assignment, announcement, and management data use PostgreSQL when configured.
- Deadline reminders are synchronized when an authenticated user opens the app. Background Web Push, email delivery, and scheduled workers remain later-phase work.
- Credential-free tests verify submission policy, database idempotency, and production compilation; a real R2 transfer still requires the configured Cloudflare bucket and exact-origin CORS policy.
- Protected HTML is intentionally not cached offline after authentication; the offline shell remains available without exposing a previous user's class records.
- Academic management mutations are retained in transactional PostgreSQL audit records; authentication events continue as structured server logs until the cross-service audit bridge is enabled.
- Live Supabase email, recovery, approval, and role-update flows require project credentials and redirect/email configuration.
- Physical Android-device certification remains a pilot activity; compatibility is based on browser capability, not only Android version.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [Local database seed](docs/LOCAL_SEED.md)
- [Authorization](docs/AUTHORIZATION.md)
- [Storage](docs/STORAGE.md)
- [Security](docs/SECURITY.md)
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Production readiness](docs/PRODUCTION_READINESS.md)
- [Backup and recovery](docs/BACKUP_RECOVERY.md)
- [Monitoring and operations](docs/OPERATIONS.md)
- [Accessibility audit](docs/ACCESSIBILITY.md)
- [Performance](docs/PERFORMANCE.md)
- [Incident response](docs/INCIDENT_RESPONSE.md)
- [Class pilot](docs/CLASS_PILOT.md)
- [Roadmap](docs/ROADMAP.md)
