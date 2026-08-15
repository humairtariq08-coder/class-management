import "server-only";

import { and, desc, eq, inArray, isNull, lte, or } from "drizzle-orm";
import type { CourseColor, SubmissionState } from "@/features/academic/types";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import {
  announcementReads,
  announcements,
  assignments,
  courseEnrollments,
  courses,
  courseTeachers,
  profiles,
  sectionMembers,
  submissions,
} from "@/lib/database/schema";
import { getActorAccess } from "./academic";

const courseColors = new Set<CourseColor>([
  "indigo",
  "cyan",
  "emerald",
  "amber",
  "rose",
  "violet",
]);

function color(value: string): CourseColor {
  return courseColors.has(value as CourseColor)
    ? (value as CourseColor)
    : "indigo";
}

async function actorScope(db: ClassSyncDatabase, actorId: string) {
  const access = await getActorAccess(db, actorId);
  if (!access.active) return { admin: false, courseIds: [], sectionIds: [] };
  if (access.roles.has("ADMIN")) {
    return { admin: true, courseIds: [], sectionIds: [] };
  }

  const [enrolled, teaching, memberships] = await Promise.all([
    db
      .select({ id: courseEnrollments.courseId })
      .from(courseEnrollments)
      .where(
        and(
          eq(courseEnrollments.studentId, actorId),
          eq(courseEnrollments.state, "ACTIVE"),
        ),
      ),
    db
      .select({ id: courseTeachers.courseId })
      .from(courseTeachers)
      .where(eq(courseTeachers.teacherId, actorId)),
    db
      .select({ id: sectionMembers.sectionId })
      .from(sectionMembers)
      .where(
        and(
          eq(sectionMembers.profileId, actorId),
          eq(sectionMembers.state, "ACTIVE"),
        ),
      ),
  ]);
  return {
    admin: false,
    courseIds: Array.from(
      new Set([...enrolled, ...teaching].map((row) => row.id)),
    ),
    sectionIds: memberships.map((row) => row.id),
  };
}

export async function getPersistentAssignments(
  db: ClassSyncDatabase,
  actorId: string,
) {
  const scope = await actorScope(db, actorId);
  if (!scope.admin && scope.courseIds.length === 0) return [];
  const scopeCondition = scope.admin
    ? undefined
    : inArray(assignments.courseId, scope.courseIds);
  const rows = await db
    .select({
      id: assignments.slug,
      courseId: courses.slug,
      courseCode: courses.code,
      courseTitle: courses.title,
      courseColor: courses.color,
      title: assignments.title,
      description: assignments.description,
      deadline: assignments.deadline,
      totalMarks: assignments.totalMarks,
      state: assignments.state,
      submissionState: submissions.state,
      lateAllowed: assignments.lateAllowed,
      lateDeadline: assignments.lateDeadline,
      allowedFormats: assignments.allowedFormats,
    })
    .from(assignments)
    .innerJoin(courses, eq(courses.id, assignments.courseId))
    .leftJoin(
      submissions,
      and(
        eq(submissions.assignmentId, assignments.id),
        eq(submissions.studentId, actorId),
      ),
    )
    .where(
      and(
        scopeCondition,
        isNull(assignments.archivedAt),
        inArray(assignments.state, ["PUBLISHED", "CLOSED"]),
      ),
    )
    .orderBy(desc(assignments.deadline));

  const supportedStates = new Set<SubmissionState>([
    "NOT_SUBMITTED",
    "SUBMITTED",
    "RESUBMITTED",
    "LATE",
    "GRADED",
  ]);
  return rows.map((row) => ({
    ...row,
    courseColor: color(row.courseColor),
    deadline: row.deadline.toISOString(),
    lateDeadline: row.lateDeadline?.toISOString(),
    status:
      row.state === "CLOSED" ? ("CLOSED" as const) : ("PUBLISHED" as const),
    submissionState: supportedStates.has(row.submissionState as SubmissionState)
      ? (row.submissionState as SubmissionState)
      : ("NOT_SUBMITTED" as const),
  }));
}

export async function getPersistentAnnouncements(
  db: ClassSyncDatabase,
  actorId: string,
) {
  const scope = await actorScope(db, actorId);
  if (
    !scope.admin &&
    scope.courseIds.length === 0 &&
    scope.sectionIds.length === 0
  ) {
    return [];
  }
  const scopeCondition = scope.admin
    ? undefined
    : or(
        scope.sectionIds.length
          ? inArray(announcements.sectionId, scope.sectionIds)
          : undefined,
        scope.courseIds.length
          ? inArray(announcements.courseId, scope.courseIds)
          : undefined,
      );
  const rows = await db
    .select({
      id: announcements.id,
      title: announcements.title,
      body: announcements.body,
      priority: announcements.priority,
      author: profiles.fullName,
      courseCode: courses.code,
      publishedAt: announcements.publishedAt,
      pinned: announcements.pinned,
      readAt: announcementReads.readAt,
    })
    .from(announcements)
    .innerJoin(profiles, eq(profiles.id, announcements.createdBy))
    .leftJoin(courses, eq(courses.id, announcements.courseId))
    .leftJoin(
      announcementReads,
      and(
        eq(announcementReads.announcementId, announcements.id),
        eq(announcementReads.profileId, actorId),
      ),
    )
    .where(
      and(
        scopeCondition,
        isNull(announcements.archivedAt),
        lte(announcements.publishedAt, new Date()),
      ),
    )
    .orderBy(desc(announcements.pinned), desc(announcements.publishedAt));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    priority: row.priority,
    author: row.author,
    scope: row.courseCode ?? "Whole section",
    publishedAt: row.publishedAt.toISOString(),
    pinned: row.pinned,
    read: Boolean(row.readAt),
  }));
}
