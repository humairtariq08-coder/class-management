"use server";

import { revalidatePath } from "next/cache";
import type { User } from "@supabase/supabase-js";
import {
  roleAssignmentSchema,
  type AuthFormState,
} from "@/features/auth/validation";
import { requireWorkspaceProfile } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { writeAuditEvent } from "@/server/services/audit";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import {
  assertRateLimit,
  RATE_LIMIT_POLICIES,
  RateLimitExceededError,
} from "@/server/services/rate-limit";

function updatedMetadata(
  user: User,
  input: ReturnType<typeof roleAssignmentSchema.parse>,
) {
  return {
    ...user.app_metadata,
    account_status: input.accountState,
    roles: Array.from(new Set(input.roles)),
    section_ids: Array.from(new Set(input.sectionIds)),
    course_ids: Array.from(new Set(input.courseIds)),
    teaching_course_ids: Array.from(new Set(input.teachingCourseIds)),
  };
}

export async function updateUserAccessAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const actor = await requireWorkspaceProfile("ADMIN");
  if (isDatabaseConfigured()) {
    try {
      await assertRateLimit(getDatabase(), {
        identifier: actor.id,
        operation: "administration_mutation",
        policy: RATE_LIMIT_POLICIES.mutation,
      });
    } catch (error) {
      if (error instanceof RateLimitExceededError) {
        return { status: "error", message: error.message };
      }
      throw error;
    }
  }
  const parsed = roleAssignmentSchema.safeParse({
    userId: formData.get("userId"),
    accountState: formData.get("accountState"),
    roles: formData.getAll("roles"),
    sectionIds: formData.getAll("sectionIds"),
    courseIds: formData.getAll("courseIds"),
    teachingCourseIds: formData.getAll("teachingCourseIds"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Review the selected account state, roles, and memberships.",
      errors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  if (
    parsed.data.userId === actor.id &&
    (!parsed.data.roles.includes("ADMIN") ||
      parsed.data.accountState !== "ACTIVE")
  ) {
    return {
      status: "error",
      message: "You cannot remove or restrict your own administrator access.",
    };
  }

  const admin = createAdminClient();
  if (!admin) {
    return {
      status: "error",
      message:
        "The server-side Supabase administrator client is not configured.",
    };
  }

  const { data: current, error: readError } =
    await admin.auth.admin.getUserById(parsed.data.userId);
  if (readError || !current.user) {
    return { status: "error", message: "The selected user no longer exists." };
  }

  const previousRoles = Array.isArray(current.user.app_metadata.roles)
    ? current.user.app_metadata.roles.join(",")
    : "";
  const { error } = await admin.auth.admin.updateUserById(parsed.data.userId, {
    app_metadata: updatedMetadata(current.user, parsed.data),
  });
  if (error) {
    return {
      status: "error",
      message: "Access could not be updated. No changes were confirmed.",
    };
  }

  writeAuditEvent({
    eventType: "ROLE_CHANGED",
    actorId: actor.id,
    targetId: parsed.data.userId,
    metadata: {
      previousRoles,
      roles: parsed.data.roles.join(","),
      accountState: parsed.data.accountState,
    },
  });
  revalidatePath("/admin");
  return { status: "success", message: "Access updated and audited." };
}
