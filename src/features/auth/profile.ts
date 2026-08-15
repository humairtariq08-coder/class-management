import type { User } from "@supabase/supabase-js";
import { z } from "zod";
import { ACCOUNT_STATES, ROLES, type AuthorizationProfile } from "./types";

const trustedAuthorizationMetadataSchema = z
  .object({
    account_status: z.enum(ACCOUNT_STATES).optional(),
    roles: z.array(z.enum(ROLES)).optional(),
    section_ids: z.array(z.string().min(1)).optional(),
    course_ids: z.array(z.string().min(1)).optional(),
    teaching_course_ids: z.array(z.string().min(1)).optional(),
  })
  .passthrough();

function unique<T extends string>(values: T[] | undefined): T[] {
  return Array.from(new Set(values ?? []));
}

function optionalUserMetadata(
  metadata: Record<string, unknown>,
  key: string,
): string | null {
  const value = metadata[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function profileFromSupabaseUser(user: User): AuthorizationProfile {
  const parsedMetadata = trustedAuthorizationMetadataSchema.safeParse(
    user.app_metadata,
  );
  const trusted = parsedMetadata.success ? parsedMetadata.data : {};
  const email = user.email?.trim().toLowerCase() ?? "";
  const requestedName = optionalUserMetadata(user.user_metadata, "full_name");

  return {
    id: user.id,
    email,
    fullName: requestedName ?? email.split("@")[0] ?? "ClassSync member",
    registrationNumber: optionalUserMetadata(
      user.user_metadata,
      "registration_number",
    ),
    accountState: trusted.account_status ?? "PENDING",
    roles: unique(trusted.roles),
    sectionIds: unique(trusted.section_ids),
    courseIds: unique(trusted.course_ids),
    teachingCourseIds: unique(trusted.teaching_course_ids),
    emailVerified: Boolean(user.email_confirmed_at),
  };
}
