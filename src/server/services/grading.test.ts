// @vitest-environment node

import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import * as schema from "@/lib/database/schema";
import { auditLogs, notifications, submissions } from "@/lib/database/schema";
import { seedDatabase, seedIds } from "@/lib/database/seed";
import { getAssignmentSubmissionPageData } from "@/server/repositories/submissions";

vi.mock("server-only", () => ({}));

import { gradeSubmission } from "./grading";

describe("grading service", () => {
  let client: PGlite;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeEach(async () => {
    client = new PGlite();
    db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
    await seedDatabase(db as unknown as ClassSyncDatabase);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-19T11:00:00Z"));
  });

  afterEach(async () => {
    vi.useRealTimers();
    await client.close();
  });

  it("lets only the assigned grading teacher publish and audits the change", async () => {
    const submissionId = "80000000-0000-4000-8000-000000000003";
    const input = {
      submissionId,
      intent: "PUBLISH" as const,
      grade: 27,
      feedback: "Accurate comparison and clear simulation output.",
    };

    await expect(
      gradeSubmission(
        db as unknown as ClassSyncDatabase,
        seedIds.people.teacherB,
        input,
      ),
    ).rejects.toThrow("Only an assigned teacher");
    await expect(
      gradeSubmission(
        db as unknown as ClassSyncDatabase,
        seedIds.people.students[0],
        input,
      ),
    ).rejects.toThrow("Only an assigned teacher");

    await gradeSubmission(
      db as unknown as ClassSyncDatabase,
      seedIds.people.teacherA,
      input,
    );
    await gradeSubmission(
      db as unknown as ClassSyncDatabase,
      seedIds.people.teacherA,
      input,
    );
    const [stored] = await db
      .select()
      .from(submissions)
      .where(eq(submissions.id, submissionId));
    const [auditCount] = await db
      .select({ value: count() })
      .from(auditLogs)
      .where(eq(auditLogs.eventType, "GRADE_CHANGED"));
    const [notification] = await db
      .select()
      .from(notifications)
      .where(eq(notifications.recipientId, seedIds.people.students[0]));

    expect(stored).toMatchObject({
      state: "GRADED",
      grade: 27,
      gradedBy: seedIds.people.teacherA,
    });
    expect(Number(auditCount?.value)).toBe(1);
    expect(notification).toMatchObject({ type: "GRADE_PUBLISHED" });

    const ownerView = await getAssignmentSubmissionPageData(
      db as unknown as ClassSyncDatabase,
      seedIds.people.students[0],
    );
    const otherView = await getAssignmentSubmissionPageData(
      db as unknown as ClassSyncDatabase,
      seedIds.people.students[1],
    );
    expect(
      ownerView.assignments.find((item) => item.id === seedIds.assignments[2])
        ?.submission?.grade,
    ).toBe(27);
    expect(
      otherView.assignments.find((item) => item.id === seedIds.assignments[2])
        ?.submission,
    ).toBeNull();
  });

  it("returns a submission with feedback, hides marks, and audits the review", async () => {
    const submissionId = "80000000-0000-4000-8000-000000000003";
    await gradeSubmission(
      db as unknown as ClassSyncDatabase,
      seedIds.people.teacherA,
      {
        submissionId,
        intent: "RETURN",
        grade: null,
        feedback: "Add the missing turnaround-time table.",
      },
    );
    const [stored] = await db
      .select()
      .from(submissions)
      .where(eq(submissions.id, submissionId));
    expect(stored).toMatchObject({ state: "RETURNED", grade: null });
    const ownerView = await getAssignmentSubmissionPageData(
      db as unknown as ClassSyncDatabase,
      seedIds.people.students[0],
    );
    expect(
      ownerView.assignments.find((item) => item.id === seedIds.assignments[2])
        ?.submission,
    ).toMatchObject({
      grade: null,
      feedback: "Add the missing turnaround-time table.",
    });
  });
});
