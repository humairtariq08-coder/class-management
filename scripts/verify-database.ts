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
  profiles,
  scheduleExceptions,
  sectionMembers,
  submissions,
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
