# Architecture

## Decision

ClassSync is a modular monolith built with the Next.js App Router. Server Components render read-heavy views; Server Actions and route handlers form the mutation/API boundary. Business rules live in services, persistence in repositories, and external clients behind narrow adapters. This keeps the MVP deployable as one Vercel application without creating university-wide service complexity.

## Project shape

```text
src/
├── app/                    routes, layouts, metadata and HTTP boundaries
├── components/
│   ├── ui/                 shadcn/ui primitives
│   ├── layout/             navigation and responsive shells
│   └── shared/             cross-feature product components
├── features/               feature-owned UI, validation and view models
├── lib/
│   ├── auth/               Supabase session helpers
│   ├── authorization/      permission and membership policies
│   ├── database/           Drizzle schema and database client
│   ├── r2/                 private object storage adapter
│   ├── utilities/          pure shared helpers
│   └── validation/         Zod schemas and environment validation
├── server/
│   ├── actions/            authenticated server mutations
│   ├── repositories/       data access
│   └── services/           transactions and business rules
├── tests/                  shared setup and E2E suites
└── types/                  cross-feature contracts
drizzle/                    generated, reviewed PostgreSQL migrations
docs/                       architecture and operations documentation
public/                     manifest, icons and offline service worker
```

Feature folders will be introduced with their phases: announcements, assignments, authentication, courses, dashboard, documents, grading, schedules, storage, and submissions. Empty scaffolds are intentionally avoided; each folder must own production code when created.

## Runtime boundaries

1. Browser code receives only public Supabase values and short-lived signed URLs.
2. Next.js server code validates identity, role, membership, input, deadline, quota, and ownership.
3. Repositories access PostgreSQL through Drizzle; services coordinate transactions.
4. R2 stores bytes. PostgreSQL stores searchable metadata and authorization relationships.
5. Background notification delivery will use an idempotent outbox/worker design in its later phase.

## Rendering and caching

- Personalized and protected pages are dynamic and never publicly cached.
- Public/static shell assets use normal immutable asset caching.
- Previously viewed safe read-only data may be cached by the PWA later; protected responses and signed URLs are never placed in the service-worker cache.
- Submission success is shown only after server confirmation.

## Time and identifiers

Database timestamps use UTC. User-facing dates default to `Asia/Karachi`. Public identifiers and R2 object segments use UUIDs, not user-controlled filenames.

## Architecture records

- **ADR-001:** Modular monolith for the single-section MVP.
- **ADR-002:** Supabase PostgreSQL is authoritative structured storage.
- **ADR-003:** Private Cloudflare R2 stores all large document bytes.
- **ADR-004:** Server-side authorization is mandatory; client role checks affect presentation only.
- **ADR-005:** PWA behavior is progressive enhancement so older Android devices retain core browser access.
