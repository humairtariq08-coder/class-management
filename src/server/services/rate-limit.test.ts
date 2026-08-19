// @vitest-environment node

import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import * as schema from "@/lib/database/schema";

vi.mock("server-only", () => ({}));

import { consumeRateLimit, rateLimitKey } from "./rate-limit";

describe("durable rate limiting", () => {
  let client: PGlite;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeEach(async () => {
    process.env.RATE_LIMIT_SECRET =
      "test-rate-limit-secret-at-least-32-characters";
    client = new PGlite();
    db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
  });

  afterEach(async () => {
    await client.close();
  });

  it("allows the configured count, blocks the next request, and resets by window", async () => {
    const policy = { limit: 2, windowSeconds: 60 };
    const key = rateLimitKey("student-profile-id");
    const firstWindow = new Date("2026-08-19T10:00:10Z");
    const first = await consumeRateLimit(db as unknown as ClassSyncDatabase, {
      key,
      operation: "test_mutation",
      policy,
      now: firstWindow,
    });
    const second = await consumeRateLimit(db as unknown as ClassSyncDatabase, {
      key,
      operation: "test_mutation",
      policy,
      now: firstWindow,
    });
    const blocked = await consumeRateLimit(db as unknown as ClassSyncDatabase, {
      key,
      operation: "test_mutation",
      policy,
      now: firstWindow,
    });
    const nextWindow = await consumeRateLimit(
      db as unknown as ClassSyncDatabase,
      {
        key,
        operation: "test_mutation",
        policy,
        now: new Date("2026-08-19T10:01:00Z"),
      },
    );

    expect(first).toMatchObject({ allowed: true, remaining: 1 });
    expect(second).toMatchObject({ allowed: true, remaining: 0 });
    expect(blocked).toMatchObject({ allowed: false, remaining: 0 });
    expect(nextWindow).toMatchObject({ allowed: true, remaining: 1 });
  });

  it("stores a one-way keyed hash instead of the raw identifier", () => {
    expect(rateLimitKey("student-profile-id")).toMatch(/^[a-f0-9]{64}$/);
    expect(rateLimitKey("student-profile-id")).not.toContain(
      "student-profile-id",
    );
  });
});
