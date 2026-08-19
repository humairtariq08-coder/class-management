import "server-only";

import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import type { CourseColor } from "@/features/academic/types";
import { formatBytes } from "@/features/storage/policy";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import {
  courseEnrollments,
  courses,
  courseTeachers,
  documents,
  profiles,
  resources,
  sectionMembers,
} from "@/lib/database/schema";
import { getActorAccess } from "./academic";

const colors = new Set<CourseColor>([
  "indigo",
  "cyan",
  "emerald",
  "amber",
  "rose",
  "violet",
]);

function courseColor(value: string): CourseColor {
  return colors.has(value as CourseColor) ? (value as CourseColor) : "indigo";
}

function safeExternalUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

async function accessibleCourseIds(
  db: ClassSyncDatabase,
  actorId: string,
  admin: boolean,
) {
  if (admin) return null;
  const [enrolled, teaching, sections] = await Promise.all([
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
  const sectionIds = sections.map((row) => row.id);
  const sectionCourses = sectionIds.length
    ? await db
        .select({ id: courses.id })
        .from(courses)
        .where(inArray(courses.sectionId, sectionIds))
    : [];
  return Array.from(
    new Set([...enrolled, ...teaching, ...sectionCourses].map((row) => row.id)),
  );
}

async function manageableCourseIds(
  db: ClassSyncDatabase,
  actorId: string,
  access: Awaited<ReturnType<typeof getActorAccess>>,
) {
  if (access.roles.has("ADMIN")) return null;
  const [teaching, representedSections] = await Promise.all([
    access.roles.has("TEACHER")
      ? db
          .select({ id: courseTeachers.courseId })
          .from(courseTeachers)
          .where(eq(courseTeachers.teacherId, actorId))
      : [],
    access.roles.has("CR")
      ? db
          .select({ id: sectionMembers.sectionId })
          .from(sectionMembers)
          .where(
            and(
              eq(sectionMembers.profileId, actorId),
              eq(sectionMembers.state, "ACTIVE"),
              eq(sectionMembers.isRepresentative, true),
            ),
          )
      : [],
  ]);
  const sectionIds = representedSections.map((row) => row.id);
  const representedCourses = sectionIds.length
    ? await db
        .select({ id: courses.id })
        .from(courses)
        .where(inArray(courses.sectionId, sectionIds))
    : [];
  return Array.from(
    new Set([...teaching, ...representedCourses].map((row) => row.id)),
  );
}

export async function getResourcePageData(
  db: ClassSyncDatabase,
  actorId: string,
) {
  const access = await getActorAccess(db, actorId);
  if (!access.active)
    return { courses: [], resources: [], uploadCourseIds: [] };
  const [readableIds, writableIds] = await Promise.all([
    accessibleCourseIds(db, actorId, access.roles.has("ADMIN")),
    manageableCourseIds(db, actorId, access),
  ]);
  if (readableIds && readableIds.length === 0) {
    return { courses: [], resources: [], uploadCourseIds: [] };
  }
  const scope = readableIds ? inArray(courses.id, readableIds) : undefined;
  const [courseRows, resourceRows] = await Promise.all([
    db
      .select({
        id: courses.id,
        code: courses.code,
        title: courses.title,
        color: courses.color,
      })
      .from(courses)
      .where(and(scope, isNull(courses.archivedAt)))
      .orderBy(asc(courses.code)),
    db
      .select({
        id: resources.id,
        courseId: resources.courseId,
        title: resources.title,
        category: resources.category,
        originalName: documents.originalName,
        contentType: documents.contentType,
        sizeBytes: documents.sizeBytes,
        uploadedAt: resources.createdAt,
        uploadedBy: profiles.fullName,
        archivedAt: resources.archivedAt,
        documentId: resources.documentId,
        externalUrl: resources.externalUrl,
      })
      .from(resources)
      .innerJoin(courses, eq(courses.id, resources.courseId))
      .innerJoin(profiles, eq(profiles.id, resources.uploadedBy))
      .leftJoin(documents, eq(documents.id, resources.documentId))
      .where(scope)
      .orderBy(desc(resources.createdAt)),
  ]);
  return {
    courses: courseRows.map((course) => ({
      ...course,
      color: courseColor(course.color),
    })),
    resources: resourceRows.map((resource) => ({
      id: resource.id,
      courseId: resource.courseId,
      title: resource.title,
      category: resource.category,
      fileType:
        resource.originalName?.split(".").at(-1)?.toUpperCase() ??
        resource.contentType ??
        "LINK",
      size: resource.sizeBytes ? formatBytes(resource.sizeBytes) : "External",
      uploadedAt: resource.uploadedAt.toISOString(),
      uploadedBy: resource.uploadedBy,
      archived: Boolean(resource.archivedAt),
      documentId: resource.documentId,
      externalUrl: safeExternalUrl(resource.externalUrl),
    })),
    uploadCourseIds: writableIds ?? courseRows.map((course) => course.id),
  };
}
