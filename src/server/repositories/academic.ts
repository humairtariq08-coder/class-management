import "server-only";

import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import {
  announcements,
  assignments,
  auditLogs,
  classSchedules,
  courseTeachers,
  courses,
  profiles,
  programs,
  roles,
  scheduleExceptions,
  sectionMembers,
  sections,
  semesters,
  userRoles,
} from "@/lib/database/schema";

export type AcademicDatabase = ClassSyncDatabase;

export async function getActorAccess(db: AcademicDatabase, actorId: string) {
  const [profile] = await db
    .select({ accountState: profiles.accountState })
    .from(profiles)
    .where(eq(profiles.id, actorId))
    .limit(1);
  const actorRoles = await db
    .select({ code: roles.code })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.profileId, actorId));
  return {
    active: profile?.accountState === "ACTIVE",
    roles: new Set(actorRoles.map(({ code }) => code)),
  };
}

export async function isCourseTeacher(
  db: AcademicDatabase,
  actorId: string,
  courseId: string,
) {
  const [row] = await db
    .select({ courseId: courseTeachers.courseId })
    .from(courseTeachers)
    .where(
      and(
        eq(courseTeachers.teacherId, actorId),
        eq(courseTeachers.courseId, courseId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function isSectionRepresentative(
  db: AcademicDatabase,
  actorId: string,
  sectionId: string,
) {
  const [row] = await db
    .select({ profileId: sectionMembers.profileId })
    .from(sectionMembers)
    .where(
      and(
        eq(sectionMembers.profileId, actorId),
        eq(sectionMembers.sectionId, sectionId),
        eq(sectionMembers.state, "ACTIVE"),
        eq(sectionMembers.isRepresentative, true),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export function listAcademicCatalog(db: AcademicDatabase) {
  return Promise.all([
    db
      .select({ id: programs.id, name: programs.name, code: programs.code })
      .from(programs)
      .orderBy(asc(programs.name)),
    db
      .select({ id: semesters.id, name: semesters.name })
      .from(semesters)
      .orderBy(desc(semesters.startsOn)),
    db
      .select({ id: sections.id, name: sections.name })
      .from(sections)
      .where(isNull(sections.archivedAt))
      .orderBy(asc(sections.name)),
    db
      .select({ id: profiles.id, name: profiles.fullName })
      .from(profiles)
      .innerJoin(userRoles, eq(userRoles.profileId, profiles.id))
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(eq(roles.code, "TEACHER"))
      .orderBy(asc(profiles.fullName)),
  ]).then(([programRows, semesterRows, sectionRows, teacherRows]) => ({
    programs: programRows,
    semesters: semesterRows,
    sections: sectionRows,
    teachers: teacherRows,
  }));
}

export function listCourses(db: AcademicDatabase) {
  return db
    .select({
      id: courses.id,
      slug: courses.slug,
      code: courses.code,
      title: courses.title,
      shortTitle: courses.shortTitle,
      description: courses.description,
      credits: courses.credits,
      color: courses.color,
      room: courses.room,
      progress: courses.progress,
      programId: courses.programId,
      semesterId: courses.semesterId,
      sectionId: courses.sectionId,
      archivedAt: courses.archivedAt,
    })
    .from(courses)
    .orderBy(asc(courses.code));
}

export function listSchedules(db: AcademicDatabase) {
  return db
    .select({
      id: classSchedules.id,
      sectionId: classSchedules.sectionId,
      courseId: classSchedules.courseId,
      courseCode: courses.code,
      teacherId: classSchedules.teacherId,
      weekday: classSchedules.weekday,
      startTime: classSchedules.startTime,
      endTime: classSchedules.endTime,
      room: classSchedules.room,
      classType: classSchedules.classType,
      active: classSchedules.active,
    })
    .from(classSchedules)
    .innerJoin(courses, eq(courses.id, classSchedules.courseId))
    .orderBy(asc(classSchedules.weekday), asc(classSchedules.startTime));
}

export function listScheduleExceptions(db: AcademicDatabase) {
  return db
    .select({
      id: scheduleExceptions.id,
      sectionId: scheduleExceptions.sectionId,
      courseId: scheduleExceptions.courseId,
      courseCode: courses.code,
      affectedDate: scheduleExceptions.affectedDate,
      type: scheduleExceptions.type,
      reason: scheduleExceptions.reason,
    })
    .from(scheduleExceptions)
    .innerJoin(courses, eq(courses.id, scheduleExceptions.courseId))
    .orderBy(desc(scheduleExceptions.affectedDate));
}

export function listAssignments(db: AcademicDatabase) {
  return db
    .select({
      id: assignments.id,
      courseId: assignments.courseId,
      courseCode: courses.code,
      slug: assignments.slug,
      title: assignments.title,
      description: assignments.description,
      totalMarks: assignments.totalMarks,
      publishAt: assignments.publishAt,
      deadline: assignments.deadline,
      lateAllowed: assignments.lateAllowed,
      lateDeadline: assignments.lateDeadline,
      allowedFormats: assignments.allowedFormats,
      maxFileSizeBytes: assignments.maxFileSizeBytes,
      multipleFilesAllowed: assignments.multipleFilesAllowed,
      resubmissionAllowed: assignments.resubmissionAllowed,
      maxVersions: assignments.maxVersions,
      state: assignments.state,
      archivedAt: assignments.archivedAt,
    })
    .from(assignments)
    .innerJoin(courses, eq(courses.id, assignments.courseId))
    .orderBy(desc(assignments.deadline));
}

export function listAnnouncements(db: AcademicDatabase) {
  return db
    .select({
      id: announcements.id,
      sectionId: announcements.sectionId,
      courseId: announcements.courseId,
      title: announcements.title,
      body: announcements.body,
      priority: announcements.priority,
      pinned: announcements.pinned,
      publishedAt: announcements.publishedAt,
      archivedAt: announcements.archivedAt,
    })
    .from(announcements)
    .orderBy(desc(announcements.publishedAt));
}

export async function getManagementView(
  db: AcademicDatabase,
  actorId: string,
  workspace: "ADMIN" | "CR" | "TEACHER",
) {
  const [
    catalog,
    courseRows,
    scheduleRows,
    exceptionRows,
    assignmentRows,
    announcementRows,
  ] = await Promise.all([
    listAcademicCatalog(db),
    listCourses(db),
    listSchedules(db),
    listScheduleExceptions(db),
    listAssignments(db),
    listAnnouncements(db),
  ]);

  if (workspace === "ADMIN") {
    return {
      catalog,
      courses: courseRows,
      schedules: scheduleRows,
      exceptions: exceptionRows,
      assignments: assignmentRows,
      announcements: announcementRows,
    };
  }

  const allowedCourseIds = new Set<string>();
  const allowedSectionIds = new Set<string>();
  if (workspace === "TEACHER") {
    const rows = await db
      .select({
        courseId: courseTeachers.courseId,
        sectionId: courses.sectionId,
      })
      .from(courseTeachers)
      .innerJoin(courses, eq(courses.id, courseTeachers.courseId))
      .where(eq(courseTeachers.teacherId, actorId));
    rows.forEach((row) => {
      allowedCourseIds.add(row.courseId);
      allowedSectionIds.add(row.sectionId);
    });
  } else {
    const rows = await db
      .select({ sectionId: sectionMembers.sectionId })
      .from(sectionMembers)
      .where(
        and(
          eq(sectionMembers.profileId, actorId),
          eq(sectionMembers.state, "ACTIVE"),
          eq(sectionMembers.isRepresentative, true),
        ),
      );
    rows.forEach((row) => allowedSectionIds.add(row.sectionId));
    courseRows
      .filter((course) => allowedSectionIds.has(course.sectionId))
      .forEach((course) => allowedCourseIds.add(course.id));
  }

  return {
    catalog: {
      ...catalog,
      sections: catalog.sections.filter((section) =>
        allowedSectionIds.has(section.id),
      ),
    },
    courses: courseRows.filter((course) => allowedCourseIds.has(course.id)),
    schedules: scheduleRows.filter((row) => allowedCourseIds.has(row.courseId)),
    exceptions: exceptionRows.filter((row) =>
      allowedCourseIds.has(row.courseId),
    ),
    assignments: assignmentRows.filter((row) =>
      allowedCourseIds.has(row.courseId),
    ),
    announcements: announcementRows.filter(
      (row) =>
        allowedSectionIds.has(row.sectionId) &&
        (!row.courseId || allowedCourseIds.has(row.courseId)),
    ),
  };
}

export async function writeAuditLog(
  db: AcademicDatabase,
  event: {
    eventType: string;
    actorId: string;
    targetType: string;
    targetId?: string;
    metadata?: Record<string, string | number | boolean | null>;
  },
) {
  await db.insert(auditLogs).values(event);
}
