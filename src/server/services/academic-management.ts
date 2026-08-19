import "server-only";

import { eq } from "drizzle-orm";
import type { z } from "zod";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import {
  announcements,
  assignments,
  classSchedules,
  courses,
  scheduleExceptions,
} from "@/lib/database/schema";
import type {
  announcementInputSchema,
  archiveInputSchema,
  assignmentInputSchema,
  courseInputSchema,
  scheduleExceptionInputSchema,
  scheduleInputSchema,
} from "@/features/management/validation";
import {
  getActorAccess,
  isCourseTeacher,
  isSectionRepresentative,
  writeAuditLog,
} from "@/server/repositories/academic";
import {
  notifyCourseMembers,
  notifySectionMembers,
} from "@/server/services/notifications";

type CourseInput = z.infer<typeof courseInputSchema>;
type ScheduleInput = z.infer<typeof scheduleInputSchema>;
type ScheduleExceptionInput = z.infer<typeof scheduleExceptionInputSchema>;
type AssignmentInput = z.infer<typeof assignmentInputSchema>;
type AnnouncementInput = z.infer<typeof announcementInputSchema>;
type ArchiveInput = z.infer<typeof archiveInputSchema>;

function utcDate(value: string) {
  return new Date(`${value}:00.000Z`);
}

export class AcademicAuthorizationError extends Error {
  constructor(message = "You do not have permission for this academic scope.") {
    super(message);
    this.name = "AcademicAuthorizationError";
  }
}

async function requireActor(db: ClassSyncDatabase, actorId: string) {
  const access = await getActorAccess(db, actorId);
  if (!access.active) {
    throw new AcademicAuthorizationError(
      "An active database profile is required.",
    );
  }
  return access;
}

async function requireAdmin(db: ClassSyncDatabase, actorId: string) {
  const access = await requireActor(db, actorId);
  if (!access.roles.has("ADMIN")) throw new AcademicAuthorizationError();
}

async function requireCourseAuthor(
  db: ClassSyncDatabase,
  actorId: string,
  courseId: string,
) {
  const access = await requireActor(db, actorId);
  if (
    !access.roles.has("ADMIN") &&
    !(
      access.roles.has("TEACHER") &&
      (await isCourseTeacher(db, actorId, courseId))
    )
  ) {
    throw new AcademicAuthorizationError();
  }
}

async function requireSectionCoordinator(
  db: ClassSyncDatabase,
  actorId: string,
  sectionId: string,
  courseId?: string,
) {
  const access = await requireActor(db, actorId);
  const teacherAllowed =
    Boolean(courseId) &&
    access.roles.has("TEACHER") &&
    (await isCourseTeacher(db, actorId, courseId!));
  const crAllowed =
    access.roles.has("CR") &&
    (await isSectionRepresentative(db, actorId, sectionId));
  if (!access.roles.has("ADMIN") && !teacherAllowed && !crAllowed) {
    throw new AcademicAuthorizationError();
  }
}

export async function saveCourse(
  db: ClassSyncDatabase,
  actorId: string,
  input: CourseInput,
) {
  await requireAdmin(db, actorId);
  return db.transaction(async (tx) => {
    const values = {
      programId: input.programId,
      semesterId: input.semesterId,
      sectionId: input.sectionId,
      slug: input.slug,
      code: input.code.toUpperCase(),
      title: input.title,
      shortTitle: input.shortTitle,
      description: input.description,
      credits: input.credits,
      color: input.color,
      room: input.room || null,
      updatedAt: new Date(),
    };
    const [saved] = input.id
      ? await tx
          .update(courses)
          .set(values)
          .where(eq(courses.id, input.id))
          .returning({ id: courses.id })
      : await tx.insert(courses).values(values).returning({ id: courses.id });
    if (!saved) throw new Error("Course was not found.");
    await writeAuditLog(tx as unknown as ClassSyncDatabase, {
      eventType: input.id ? "COURSE_UPDATED" : "COURSE_CREATED",
      actorId,
      targetType: "course",
      targetId: saved.id,
    });
    return saved.id;
  });
}

export async function saveSchedule(
  db: ClassSyncDatabase,
  actorId: string,
  input: ScheduleInput,
) {
  await requireAdmin(db, actorId);
  return db.transaction(async (tx) => {
    const values = {
      sectionId: input.sectionId,
      courseId: input.courseId,
      teacherId: input.teacherId || null,
      weekday: input.weekday,
      startTime: input.startTime,
      endTime: input.endTime,
      room: input.room,
      classType: input.classType,
      active: true,
      updatedAt: new Date(),
    };
    const [saved] = input.id
      ? await tx
          .update(classSchedules)
          .set(values)
          .where(eq(classSchedules.id, input.id))
          .returning({ id: classSchedules.id })
      : await tx
          .insert(classSchedules)
          .values(values)
          .returning({ id: classSchedules.id });
    if (!saved) throw new Error("Schedule was not found.");
    await writeAuditLog(tx as unknown as ClassSyncDatabase, {
      eventType: input.id ? "SCHEDULE_UPDATED" : "SCHEDULE_CREATED",
      actorId,
      targetType: "class_schedule",
      targetId: saved.id,
    });
    return saved.id;
  });
}

export async function createScheduleException(
  db: ClassSyncDatabase,
  actorId: string,
  input: ScheduleExceptionInput,
) {
  await requireSectionCoordinator(db, actorId, input.sectionId, input.courseId);
  return db.transaction(async (tx) => {
    const transactionDb = tx as unknown as ClassSyncDatabase;
    const [saved] = await tx
      .insert(scheduleExceptions)
      .values({
        sectionId: input.sectionId,
        courseId: input.courseId,
        originalScheduleId: input.originalScheduleId || null,
        affectedDate: input.affectedDate,
        type: input.type,
        newDate: input.newDate || null,
        newStartTime: input.newStartTime || null,
        newEndTime: input.newEndTime || null,
        newRoom: input.newRoom || null,
        reason: input.reason,
        createdBy: actorId,
      })
      .returning({ id: scheduleExceptions.id });
    await writeAuditLog(transactionDb, {
      eventType: "SCHEDULE_EXCEPTION_CREATED",
      actorId,
      targetType: "schedule_exception",
      targetId: saved!.id,
      metadata: { type: input.type },
    });
    await notifySectionMembers(
      transactionDb,
      input.sectionId,
      {
        type: input.type,
        title:
          input.type === "CANCELLED"
            ? "Class cancelled"
            : input.type === "ROOM_CHANGED"
              ? "Class room changed"
              : "Schedule changed",
        body: `${input.affectedDate}: ${input.reason}`,
        href: "/schedule",
        dedupeKey: `schedule:${saved!.id}`,
      },
      actorId,
    );
    return saved!.id;
  });
}

export async function saveAssignment(
  db: ClassSyncDatabase,
  actorId: string,
  input: AssignmentInput,
) {
  let previousState:
    "DRAFT" | "SCHEDULED" | "PUBLISHED" | "CLOSED" | "ARCHIVED" | undefined;
  if (input.id) {
    const [current] = await db
      .select({ courseId: assignments.courseId, state: assignments.state })
      .from(assignments)
      .where(eq(assignments.id, input.id))
      .limit(1);
    if (!current) throw new Error("Assignment was not found.");
    previousState = current.state;
    await requireCourseAuthor(db, actorId, current.courseId);
  }
  await requireCourseAuthor(db, actorId, input.courseId);
  return db.transaction(async (tx) => {
    const values = {
      courseId: input.courseId,
      slug: input.slug,
      title: input.title,
      description: input.description,
      totalMarks: input.totalMarks,
      publishAt: input.publishAt ? utcDate(input.publishAt) : null,
      deadline: utcDate(input.deadline),
      lateAllowed: input.lateAllowed,
      lateDeadline:
        input.lateAllowed && input.lateDeadline
          ? utcDate(input.lateDeadline)
          : null,
      allowedFormats: input.allowedFormats,
      maxFileSizeBytes: input.maxFileSizeMegabytes * 1024 * 1024,
      multipleFilesAllowed: input.multipleFilesAllowed,
      resubmissionAllowed: input.resubmissionAllowed,
      maxVersions: input.maxVersions,
      state: input.state,
      updatedAt: new Date(),
    };
    const [saved] = input.id
      ? await tx
          .update(assignments)
          .set(values)
          .where(eq(assignments.id, input.id))
          .returning({ id: assignments.id })
      : await tx
          .insert(assignments)
          .values({ ...values, createdBy: actorId })
          .returning({ id: assignments.id });
    if (!saved) throw new Error("Assignment was not found.");
    await writeAuditLog(tx as unknown as ClassSyncDatabase, {
      eventType: input.id ? "ASSIGNMENT_UPDATED" : "ASSIGNMENT_CREATED",
      actorId,
      targetType: "assignment",
      targetId: saved.id,
    });
    if (input.state === "PUBLISHED" && previousState !== "PUBLISHED") {
      await notifyCourseMembers(
        tx as unknown as ClassSyncDatabase,
        input.courseId,
        {
          type: "ASSIGNMENT_PUBLISHED",
          title: "New assignment published",
          body: `${input.title} is now available.`,
          href: `/assignments#${input.slug}`,
          dedupeKey: `assignment:${saved.id}`,
        },
        actorId,
      );
    }
    return saved.id;
  });
}

export async function saveAnnouncement(
  db: ClassSyncDatabase,
  actorId: string,
  input: AnnouncementInput,
) {
  if (input.id) {
    const [current] = await db
      .select({
        sectionId: announcements.sectionId,
        courseId: announcements.courseId,
      })
      .from(announcements)
      .where(eq(announcements.id, input.id))
      .limit(1);
    if (!current) throw new Error("Announcement was not found.");
    await requireSectionCoordinator(
      db,
      actorId,
      current.sectionId,
      current.courseId || undefined,
    );
  }
  await requireSectionCoordinator(
    db,
    actorId,
    input.sectionId,
    input.courseId || undefined,
  );
  return db.transaction(async (tx) => {
    const values = {
      sectionId: input.sectionId,
      courseId: input.courseId || null,
      title: input.title,
      body: input.body,
      priority: input.priority,
      pinned: input.pinned,
      updatedAt: new Date(),
    };
    const [saved] = input.id
      ? await tx
          .update(announcements)
          .set(values)
          .where(eq(announcements.id, input.id))
          .returning({ id: announcements.id })
      : await tx
          .insert(announcements)
          .values({ ...values, createdBy: actorId })
          .returning({ id: announcements.id });
    if (!saved) throw new Error("Announcement was not found.");
    await writeAuditLog(tx as unknown as ClassSyncDatabase, {
      eventType: input.id ? "ANNOUNCEMENT_UPDATED" : "ANNOUNCEMENT_CREATED",
      actorId,
      targetType: "announcement",
      targetId: saved.id,
    });
    if (!input.id) {
      const transactionDb = tx as unknown as ClassSyncDatabase;
      const payload = {
        type: "ANNOUNCEMENT_PUBLISHED",
        title: input.title,
        body: input.body,
        href: "/announcements",
        dedupeKey: `announcement:${saved.id}`,
      };
      if (input.courseId) {
        await notifyCourseMembers(
          transactionDb,
          input.courseId,
          payload,
          actorId,
        );
      } else {
        await notifySectionMembers(
          transactionDb,
          input.sectionId,
          payload,
          actorId,
        );
      }
    }
    return saved.id;
  });
}

export async function archiveAcademicEntity(
  db: ClassSyncDatabase,
  actorId: string,
  input: ArchiveInput,
) {
  const archivedAt = new Date();
  if (input.entity === "course") {
    await requireAdmin(db, actorId);
    await db
      .update(courses)
      .set({ archivedAt, updatedAt: archivedAt })
      .where(eq(courses.id, input.id));
  } else if (input.entity === "schedule") {
    await requireAdmin(db, actorId);
    await db
      .update(classSchedules)
      .set({ active: false, updatedAt: archivedAt })
      .where(eq(classSchedules.id, input.id));
  } else if (input.entity === "assignment") {
    const [record] = await db
      .select({ courseId: assignments.courseId })
      .from(assignments)
      .where(eq(assignments.id, input.id))
      .limit(1);
    if (!record) throw new Error("Assignment was not found.");
    await requireCourseAuthor(db, actorId, record.courseId);
    await db
      .update(assignments)
      .set({ state: "ARCHIVED", archivedAt, updatedAt: archivedAt })
      .where(eq(assignments.id, input.id));
  } else {
    const [record] = await db
      .select({
        sectionId: announcements.sectionId,
        courseId: announcements.courseId,
      })
      .from(announcements)
      .where(eq(announcements.id, input.id))
      .limit(1);
    if (!record) throw new Error("Announcement was not found.");
    await requireSectionCoordinator(
      db,
      actorId,
      record.sectionId,
      record.courseId || undefined,
    );
    await db
      .update(announcements)
      .set({ archivedAt, updatedAt: archivedAt })
      .where(eq(announcements.id, input.id));
  }
  await writeAuditLog(db, {
    eventType: `${input.entity.toUpperCase()}_ARCHIVED`,
    actorId,
    targetType: input.entity,
    targetId: input.id,
  });
}
