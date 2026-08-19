import "server-only";

import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { AuthorizationProfile } from "@/features/auth/types";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import {
  courseEnrollments,
  courses,
  courseTeachers,
  profiles,
  roles,
  sectionMembers,
  sections,
  userRoles,
} from "@/lib/database/schema";

function uuidValues(values: readonly string[]) {
  return values.filter((value) => /^[0-9a-f-]{36}$/i.test(value));
}

async function resolveSections(
  db: ClassSyncDatabase,
  references: readonly string[],
) {
  const ids = uuidValues(references);
  const rows = ids.length
    ? await db
        .select({ id: sections.id })
        .from(sections)
        .where(inArray(sections.id, ids))
    : [];
  if (
    references.includes("bscs-5-a") &&
    !rows.some((row) => row.id === "bscs-5-a")
  ) {
    const [mvpSection] = await db
      .select({ id: sections.id })
      .from(sections)
      .where(and(eq(sections.name, "A"), isNull(sections.archivedAt)))
      .orderBy(asc(sections.createdAt))
      .limit(1);
    if (mvpSection) rows.push(mvpSection);
  }
  return Array.from(new Set(rows.map((row) => row.id)));
}

async function resolveCourses(
  db: ClassSyncDatabase,
  references: readonly string[],
) {
  if (references.length === 0) return [];
  const ids = uuidValues(references);
  const slugs = references.filter((value) => !ids.includes(value));
  const [byId, bySlug] = await Promise.all([
    ids.length
      ? db
          .select({ id: courses.id })
          .from(courses)
          .where(inArray(courses.id, ids))
      : [],
    slugs.length
      ? db
          .select({ id: courses.id })
          .from(courses)
          .where(inArray(courses.slug, slugs))
      : [],
  ]);
  return Array.from(new Set([...byId, ...bySlug].map((row) => row.id)));
}

export async function synchronizeAuthorizationProfile(
  db: ClassSyncDatabase,
  profile: AuthorizationProfile,
) {
  await db.transaction(async (tx) => {
    await tx
      .insert(profiles)
      .values({
        id: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        registrationNumber: profile.registrationNumber,
        accountState: profile.accountState,
      })
      .onConflictDoUpdate({
        target: profiles.id,
        set: {
          email: profile.email,
          fullName: profile.fullName,
          registrationNumber: profile.registrationNumber,
          accountState: profile.accountState,
          updatedAt: new Date(),
        },
      });

    // Authenticated requests can arrive in parallel (for example, several
    // Server Components rendering at once). Serialize synchronization for one
    // identity so the replace-style membership writes cannot race each other.
    await tx
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.id, profile.id))
      .for("update");

    await tx
      .insert(roles)
      .values([
        { code: "STUDENT", name: "Student" },
        { code: "CR", name: "Class Representative" },
        { code: "TEACHER", name: "Teacher" },
        { code: "ADMIN", name: "Administrator" },
      ])
      .onConflictDoNothing();
    const assignedRoles = profile.roles.length
      ? await tx
          .select({ id: roles.id })
          .from(roles)
          .where(inArray(roles.code, profile.roles))
      : [];
    await tx.delete(userRoles).where(eq(userRoles.profileId, profile.id));
    if (assignedRoles.length) {
      await tx.insert(userRoles).values(
        assignedRoles.map((role) => ({
          profileId: profile.id,
          roleId: role.id,
          assignedBy: profile.id,
        })),
      );
    }

    const sectionIds = await resolveSections(
      tx as unknown as ClassSyncDatabase,
      profile.sectionIds,
    );
    const enrolledCourseIds = await resolveCourses(
      tx as unknown as ClassSyncDatabase,
      profile.courseIds,
    );
    const teachingCourseIds = await resolveCourses(
      tx as unknown as ClassSyncDatabase,
      profile.teachingCourseIds,
    );
    await tx
      .delete(sectionMembers)
      .where(eq(sectionMembers.profileId, profile.id));
    await tx
      .delete(courseEnrollments)
      .where(eq(courseEnrollments.studentId, profile.id));
    await tx
      .delete(courseTeachers)
      .where(eq(courseTeachers.teacherId, profile.id));
    if (
      sectionIds.length &&
      profile.roles.some((role) => role === "STUDENT" || role === "CR")
    ) {
      await tx.insert(sectionMembers).values(
        sectionIds.map((sectionId) => ({
          sectionId,
          profileId: profile.id,
          isRepresentative: profile.roles.includes("CR"),
        })),
      );
    }
    if (
      enrolledCourseIds.length &&
      profile.roles.some((role) => role === "STUDENT" || role === "CR")
    ) {
      await tx.insert(courseEnrollments).values(
        enrolledCourseIds.map((courseId) => ({
          courseId,
          studentId: profile.id,
        })),
      );
    }
    if (teachingCourseIds.length && profile.roles.includes("TEACHER")) {
      await tx.insert(courseTeachers).values(
        teachingCourseIds.map((courseId) => ({
          courseId,
          teacherId: profile.id,
        })),
      );
    }
  });
}
