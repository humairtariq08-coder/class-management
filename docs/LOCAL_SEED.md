# Local database seed

The Phase 3 seed is development-only. It creates one BSCS section with one administrator, one class representative, two teachers, five students, five courses, a weekly timetable, dated changes, six announcements, resources, four assignments, and representative submitted, late, pending, and graded work.

It intentionally creates **no passwords** and never writes to Supabase Auth. The deterministic profile UUIDs are suitable for the local PGlite verification database and isolated development PostgreSQL databases. For an integrated Supabase environment, create Auth accounts through the normal registration flow and assign access through the administrator workflow; do not copy development passwords into production.

Apply reviewed migrations using the direct, session-capable connection, then seed:

```bash
pnpm db:migrate
pnpm db:seed
```

`db:seed` prefers `DIRECT_URL`, falls back to `DATABASE_URL`, is idempotent, and refuses to run when `NODE_ENV=production` unless `ALLOW_PRODUCTION_SEED=true` is deliberately supplied. The repository contains no fixed seed password.

For a credential-free clean-database check:

```bash
pnpm db:verify
```

That command creates an ignored, uniquely named PGlite directory under `.tmp`, applies every migration, seeds safely, verifies constraints, closes and reopens the database, and confirms the records persisted.
