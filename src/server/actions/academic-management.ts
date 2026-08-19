"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  announcementInputSchema,
  archiveInputSchema,
  assignmentInputSchema,
  courseInputSchema,
  formObject,
  scheduleExceptionInputSchema,
  scheduleInputSchema,
} from "@/features/management/validation";
import { requireActiveProfile } from "@/lib/auth/session";
import { getDatabase } from "@/lib/database/client";
import {
  archiveAcademicEntity,
  createScheduleException,
  saveAnnouncement,
  saveAssignment,
  saveCourse,
  saveSchedule,
} from "@/server/services/academic-management";
import {
  assertRateLimit,
  RATE_LIMIT_POLICIES,
} from "@/server/services/rate-limit";

function workspaceFor(roles: readonly string[]) {
  if (roles.includes("ADMIN")) return "/admin";
  if (roles.includes("TEACHER")) return "/teacher";
  return "/cr";
}

async function execute(
  operation: (actorId: string) => Promise<unknown>,
  success: string,
) {
  const profile = await requireActiveProfile();
  const workspace = workspaceFor(profile.roles);
  let errorMessage: string | undefined;
  try {
    await assertRateLimit(getDatabase(), {
      identifier: profile.id,
      operation: "academic_mutation",
      policy: RATE_LIMIT_POLICIES.mutation,
    });
    await operation(profile.id);
  } catch (error) {
    errorMessage =
      error instanceof Error ? error.message : "The database operation failed.";
  }
  if (errorMessage) {
    redirect(`${workspace}?error=${encodeURIComponent(errorMessage)}`);
  }
  revalidatePath(workspace);
  revalidatePath("/courses");
  revalidatePath("/schedule");
  revalidatePath("/assignments");
  revalidatePath("/announcements");
  redirect(`${workspace}?success=${encodeURIComponent(success)}`);
}

export async function saveCourseAction(formData: FormData) {
  const input = courseInputSchema.parse(formObject(formData));
  await execute(
    (actorId) => saveCourse(getDatabase(), actorId, input),
    input.id ? "Course updated." : "Course created.",
  );
}

export async function saveScheduleAction(formData: FormData) {
  const input = scheduleInputSchema.parse(formObject(formData));
  await execute(
    (actorId) => saveSchedule(getDatabase(), actorId, input),
    input.id ? "Schedule updated." : "Schedule created.",
  );
}

export async function createScheduleExceptionAction(formData: FormData) {
  const input = scheduleExceptionInputSchema.parse(formObject(formData));
  await execute(
    (actorId) => createScheduleException(getDatabase(), actorId, input),
    "Schedule change published.",
  );
}

export async function saveAssignmentAction(formData: FormData) {
  const input = assignmentInputSchema.parse(formObject(formData));
  await execute(
    (actorId) => saveAssignment(getDatabase(), actorId, input),
    input.id ? "Assignment updated." : "Assignment created.",
  );
}

export async function saveAnnouncementAction(formData: FormData) {
  const input = announcementInputSchema.parse(formObject(formData));
  await execute(
    (actorId) => saveAnnouncement(getDatabase(), actorId, input),
    input.id ? "Announcement updated." : "Announcement published.",
  );
}

export async function archiveAcademicEntityAction(formData: FormData) {
  const input = archiveInputSchema.parse(formObject(formData));
  await execute(
    (actorId) => archiveAcademicEntity(getDatabase(), actorId, input),
    `${input.entity} archived.`,
  );
}
