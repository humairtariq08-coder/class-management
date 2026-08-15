import type {
  AuthorizationDecision,
  AuthorizationProfile,
  Role,
  Workspace,
} from "./types";

export const INITIAL_SECTION_ID = "bscs-5-a";

export function hasRole(
  profile: AuthorizationProfile,
  ...roles: Role[]
): boolean {
  return roles.some((role) => profile.roles.includes(role));
}

export function activeAccountDecision(
  profile: AuthorizationProfile,
): AuthorizationDecision {
  if (!profile.emailVerified) {
    return { allowed: false, reason: "EMAIL_NOT_VERIFIED" };
  }
  if (profile.accountState !== "ACTIVE") {
    return { allowed: false, reason: "ACCOUNT_NOT_ACTIVE" };
  }
  return { allowed: true };
}

export function sectionAccessDecision(
  profile: AuthorizationProfile,
  sectionId: string,
): AuthorizationDecision {
  const active = activeAccountDecision(profile);
  if (!active.allowed) return active;
  if (hasRole(profile, "ADMIN") || profile.sectionIds.includes(sectionId)) {
    return { allowed: true };
  }
  return { allowed: false, reason: "SECTION_MEMBERSHIP_REQUIRED" };
}

export function courseAccessDecision(
  profile: AuthorizationProfile,
  courseId: string,
  mode: "read" | "teach" = "read",
): AuthorizationDecision {
  const active = activeAccountDecision(profile);
  if (!active.allowed) return active;
  if (hasRole(profile, "ADMIN")) return { allowed: true };

  const teachesCourse =
    hasRole(profile, "TEACHER") && profile.teachingCourseIds.includes(courseId);
  const studiesCourse =
    hasRole(profile, "STUDENT", "CR") && profile.courseIds.includes(courseId);

  if (mode === "teach" ? teachesCourse : teachesCourse || studiesCourse) {
    return { allowed: true };
  }
  return { allowed: false, reason: "COURSE_MEMBERSHIP_REQUIRED" };
}

export function workspaceAccessDecision(
  profile: AuthorizationProfile,
  workspace: Workspace,
): AuthorizationDecision {
  const active = activeAccountDecision(profile);
  if (!active.allowed) return active;

  const allowed =
    workspace === "ADMIN"
      ? hasRole(profile, "ADMIN")
      : workspace === "TEACHER"
        ? hasRole(profile, "TEACHER", "ADMIN")
        : hasRole(profile, "CR", "ADMIN");

  return allowed
    ? { allowed: true }
    : { allowed: false, reason: "ROLE_REQUIRED" };
}
