// @vitest-environment node

import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { and, count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { submissionObjectKey } from "@/features/storage/object-keys";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import {
  documents,
  submissions,
  submissionVersions,
} from "@/lib/database/schema";
import { seedDatabase, seedIds } from "@/lib/database/seed";
import * as schema from "@/lib/database/schema";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/r2/operations", () => ({
  createPresignedUpload: vi.fn(),
  inspectObject: vi.fn(async () => ({
    ContentLength: 5,
    ContentType: "application/pdf",
  })),
  readObjectPrefix: vi.fn(
    async () => new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
  ),
}));

import {
  completeSubmissionUpload,
  getSubmissionMetadataCsv,
  getSubmissionReceipt,
} from "./submissions";

describe("submission completion service", () => {
  let client: PGlite;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeEach(async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = "test-account";
    process.env.R2_ACCESS_KEY_ID = "test-access";
    process.env.R2_SECRET_ACCESS_KEY = "test-secret";
    process.env.R2_BUCKET_NAME = "classsync-test";
    process.env.R2_ENDPOINT = "https://test-account.r2.cloudflarestorage.com";
    client = new PGlite();
    db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
    await seedDatabase(db as unknown as ClassSyncDatabase);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-19T10:30:00Z"));
  });

  afterEach(async () => {
    vi.useRealTimers();
    await client.close();
  });

  it("commits server time once, returns the same receipt on retry, and denies another student", async () => {
    const studentId = seedIds.people.students[1];
    const otherStudentId = seedIds.people.students[2];
    const assignmentId = seedIds.assignments[2];
    const courseId = seedIds.courses[2];
    const submissionId = "82000000-0000-4000-8000-000000000001";
    const documentId = "82000000-0000-4000-8000-000000000002";
    await db.insert(documents).values({
      id: documentId,
      ownerId: studentId,
      provider: "R2",
      bucket: "classsync-test",
      objectKey: submissionObjectKey({
        semesterId: seedIds.semester,
        courseId,
        assignmentId,
        studentId,
        submissionId,
        version: 1,
        documentId,
        extension: "pdf",
      }),
      originalName: "cpu-scheduling.pdf",
      contentType: "application/pdf",
      sizeBytes: 5,
      lifecycle: "QUARANTINED",
      scanResult: "PENDING_UPLOAD",
    });
    const input = {
      assignmentId,
      submissionId,
      version: 1,
      note: "Final report",
      documentIds: [documentId],
    };

    const first = await completeSubmissionUpload(
      db as unknown as ClassSyncDatabase,
      studentId,
      input,
    );
    const repeated = await completeSubmissionUpload(
      db as unknown as ClassSyncDatabase,
      studentId,
      input,
    );
    const [versionCount] = await db
      .select({ value: count() })
      .from(submissionVersions)
      .innerJoin(
        submissions,
        eq(submissions.id, submissionVersions.submissionId),
      )
      .where(
        and(
          eq(submissions.assignmentId, assignmentId),
          eq(submissions.studentId, studentId),
        ),
      );

    expect(first.alreadyCompleted).toBe(false);
    expect(first.receipt.submittedAt).toBe("2026-08-19T10:30:00.000Z");
    expect(first.receipt.timing).toBe("ON_TIME");
    expect(repeated.alreadyCompleted).toBe(true);
    expect(repeated.receipt.receiptId).toBe(first.receipt.receiptId);
    expect(Number(versionCount?.value)).toBe(1);
    await expect(
      getSubmissionReceipt(
        db as unknown as ClassSyncDatabase,
        seedIds.people.teacherA,
        submissionId,
        1,
      ),
    ).resolves.toMatchObject({ receiptId: first.receipt.receiptId });
    await expect(
      getSubmissionMetadataCsv(
        db as unknown as ClassSyncDatabase,
        seedIds.people.teacherA,
        assignmentId,
      ),
    ).resolves.toMatchObject({
      csv: expect.stringContaining(first.receipt.receiptId),
    });
    await expect(
      getSubmissionMetadataCsv(
        db as unknown as ClassSyncDatabase,
        otherStudentId,
        assignmentId,
      ),
    ).rejects.toMatchObject({
      code: "SUBMISSION_REVIEW_FORBIDDEN",
      status: 403,
    });
    await expect(
      getSubmissionReceipt(
        db as unknown as ClassSyncDatabase,
        otherStudentId,
        submissionId,
        1,
      ),
    ).rejects.toMatchObject({
      code: "SUBMISSION_REVIEW_FORBIDDEN",
      status: 403,
    });
  });
});
