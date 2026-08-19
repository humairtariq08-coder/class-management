import { mkdir, mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { ClassSyncDatabase } from "../src/lib/database/connection";
import { seedDatabase, seedIds } from "../src/lib/database/seed";
import {
  announcements,
  assignments,
  courses,
  documents,
  profiles,
  rateLimitBuckets,
  resources,
  scheduleExceptions,
  sectionMembers,
  submissions,
  submissionVersionDocuments,
} from "../src/lib/database/schema";
import * as schema from "../src/lib/database/schema";

const tempRoot = join(process.cwd(), ".tmp");
await mkdir(tempRoot, { recursive: true });
const databaseDirectory = await mkdtemp(join(tempRoot, "classsync-db-"));

async function expectConstraint(
  label: string,
  operation: () => Promise<unknown>,
) {
  try {
    await operation();
    throw new Error(`${label} was not enforced`);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === `${label} was not enforced`
    ) {
      throw error;
    }
  }
}

const client = new PGlite(databaseDirectory);
const db = drizzle(client, { schema });

await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
await seedDatabase(db as unknown as ClassSyncDatabase);
await seedDatabase(db as unknown as ClassSyncDatabase);

const [{ value: initialCourses }] = await db
  .select({ value: count() })
  .from(courses);
const [{ value: initialAssignments }] = await db
  .select({ value: count() })
  .from(assignments);

await expectConstraint("registration number uniqueness", async () => {
  await db.insert(profiles).values({
    id: "d0000000-0000-4000-8000-000000000001",
    email: "duplicate-registration@classsync.local",
    fullName: "Duplicate Registration",
    registrationNumber: "CS-2024-002",
    accountState: "ACTIVE",
  });
});

await expectConstraint("academic membership role", async () => {
  await db.insert(sectionMembers).values({
    sectionId: seedIds.section,
    profileId: seedIds.people.teacherA,
  });
});

await expectConstraint("content scope authority", async () => {
  await db.insert(announcements).values({
    sectionId: seedIds.section,
    title: "Unauthorized announcement",
    body: "This must be rejected.",
    createdBy: seedIds.people.students[0],
  });
});

await expectConstraint("grade upper bound", async () => {
  await db
    .update(submissions)
    .set({ grade: 999 })
    .where(eq(submissions.id, "80000000-0000-4000-8000-000000000001"));
});

await expectConstraint("schedule exception source scope", async () => {
  await db.insert(scheduleExceptions).values({
    sectionId: seedIds.section,
    courseId: seedIds.courses[1],
    originalScheduleId: seedIds.schedules[0],
    affectedDate: "2026-08-24",
    type: "CANCELLED",
    reason: "Deliberate cross-course verification row",
    createdBy: seedIds.people.admin,
  });
});

await expectConstraint("assignment total above existing grades", async () => {
  await db
    .update(assignments)
    .set({ totalMarks: 10 })
    .where(eq(assignments.id, seedIds.assignments[0]));
});

const verificationDocumentId = "d0000000-0000-4000-8000-000000000002";
await db.insert(documents).values({
  id: verificationDocumentId,
  ownerId: seedIds.people.teacherA,
  provider: "R2",
  bucket: "database-verification",
  objectKey: `verification/${verificationDocumentId}.pdf`,
  originalName: "verification.pdf",
  contentType: "application/pdf",
  sizeBytes: 128,
  lifecycle: "ACTIVE",
  scanResult: "SIGNATURE_VERIFIED",
});
await db.insert(resources).values({
  id: "d0000000-0000-4000-8000-000000000003",
  courseId: seedIds.courses[0],
  documentId: verificationDocumentId,
  title: "Document idempotency verification",
  category: "NOTES",
  uploadedBy: seedIds.people.teacherA,
});
await expectConstraint("resource document idempotency", async () => {
  await db.insert(resources).values({
    id: "d0000000-0000-4000-8000-000000000004",
    courseId: seedIds.courses[0],
    documentId: verificationDocumentId,
    title: "Duplicate document claim",
    category: "NOTES",
    uploadedBy: seedIds.people.teacherA,
  });
});

const submissionDocumentId = "d0000000-0000-4000-8000-000000000005";
await db.insert(documents).values({
  id: submissionDocumentId,
  ownerId: seedIds.people.students[0],
  provider: "R2",
  bucket: "database-verification",
  objectKey: `submissions/${seedIds.semester}/${seedIds.courses[0]}/${seedIds.assignments[0]}/${seedIds.people.students[0]}/80000000-0000-4000-8000-000000000001/1/${submissionDocumentId}.pdf`,
  originalName: "student-answer.pdf",
  contentType: "application/pdf",
  sizeBytes: 256,
  lifecycle: "ACTIVE",
  scanResult: "SIGNATURE_VERIFIED",
});
await db.insert(submissionVersionDocuments).values({
  submissionVersionId: "81000000-0000-4000-8000-000000000001",
  documentId: submissionDocumentId,
});
await expectConstraint("submission document idempotency", async () => {
  await db.insert(submissionVersionDocuments).values({
    submissionVersionId: "81000000-0000-4000-8000-000000000002",
    documentId: submissionDocumentId,
  });
});

await expectConstraint("positive rate-limit counters", async () => {
  await db.insert(rateLimitBuckets).values({
    bucketKey:
      "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    operation: "database_verification",
    windowStart: new Date("2026-08-19T10:00:00Z"),
    hits: 0,
    expiresAt: new Date("2026-08-19T10:02:00Z"),
  });
});

await client.close();

const reopenedClient = new PGlite(databaseDirectory);
const reopenedDb = drizzle(reopenedClient, { schema });
const [{ value: persistedCourses }] = await reopenedDb
  .select({ value: count() })
  .from(courses);
const [{ value: persistedAssignments }] = await reopenedDb
  .select({ value: count() })
  .from(assignments);
await reopenedClient.close();

if (
  initialCourses !== persistedCourses ||
  initialAssignments !== persistedAssignments
) {
  throw new Error("Seeded records did not survive a database restart.");
}

console.info(
  JSON.stringify(
    {
      cleanMigration: true,
      persistenceAfterRestart: true,
      constraints: [
        "registration number uniqueness",
        "academic membership role",
        "content scope authority",
        "grade upper bound",
        "schedule exception source scope",
        "assignment total above existing grades",
        "resource document idempotency",
        "submission document idempotency",
        "positive rate-limit counters",
      ],
      records: {
        courses: persistedCourses,
        assignments: persistedAssignments,
      },
      databaseDirectory,
    },
    null,
    2,
  ),
);
