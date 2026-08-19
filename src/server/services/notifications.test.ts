// @vitest-environment node

import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import * as schema from "@/lib/database/schema";
import { announcementReads } from "@/lib/database/schema";
import { seedDatabase, seedIds } from "@/lib/database/seed";

vi.mock("server-only", () => ({}));

import {
  getNotificationCenterData,
  markAllNotificationsRead,
  markAnnouncementRead,
  syncDeadlineReminders,
} from "./notifications";

describe("notification service", () => {
  let client: PGlite;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeEach(async () => {
    client = new PGlite();
    db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
    await seedDatabase(db as unknown as ClassSyncDatabase);
    vi.useFakeTimers();
  });

  afterEach(async () => {
    vi.useRealTimers();
    await client.close();
  });

  it("creates each deadline window once and keeps read state owner-scoped", async () => {
    const studentId = seedIds.people.students[1];
    const firstNow = new Date("2026-08-19T10:30:00Z");
    expect(
      await syncDeadlineReminders(
        db as unknown as ClassSyncDatabase,
        studentId,
        firstNow,
      ),
    ).toBe(1);
    expect(
      await syncDeadlineReminders(
        db as unknown as ClassSyncDatabase,
        studentId,
        firstNow,
      ),
    ).toBe(0);
    expect(
      await syncDeadlineReminders(
        db as unknown as ClassSyncDatabase,
        studentId,
        new Date("2026-08-21T00:00:00Z"),
      ),
    ).toBe(1);

    const before = await getNotificationCenterData(
      db as unknown as ClassSyncDatabase,
      studentId,
    );
    expect(before.unreadCount).toBe(2);
    await markAllNotificationsRead(
      db as unknown as ClassSyncDatabase,
      studentId,
    );
    const after = await getNotificationCenterData(
      db as unknown as ClassSyncDatabase,
      studentId,
    );
    expect(after.unreadCount).toBe(0);
  });

  it("tracks announcement reads for the signed-in academic scope", async () => {
    const studentId = seedIds.people.students[1];
    const announcementId = "90000000-0000-4000-8000-000000000002";
    await markAnnouncementRead(
      db as unknown as ClassSyncDatabase,
      studentId,
      announcementId,
    );
    const [read] = await db
      .select()
      .from(announcementReads)
      .where(eq(announcementReads.profileId, studentId));
    expect(read).toMatchObject({ announcementId, profileId: studentId });
  });
});
