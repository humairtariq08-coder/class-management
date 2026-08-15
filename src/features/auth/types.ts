export const ACCOUNT_STATES = [
  "PENDING",
  "ACTIVE",
  "SUSPENDED",
  "GRADUATED",
  "ARCHIVED",
] as const;

export type AccountState = (typeof ACCOUNT_STATES)[number];

export const ROLES = ["STUDENT", "CR", "TEACHER", "ADMIN"] as const;

export type Role = (typeof ROLES)[number];

export type AuthorizationProfile = {
  id: string;
  email: string;
  fullName: string;
  registrationNumber: string | null;
  accountState: AccountState;
  roles: Role[];
  sectionIds: string[];
  courseIds: string[];
  teachingCourseIds: string[];
  emailVerified: boolean;
};

export type Workspace = "CR" | "TEACHER" | "ADMIN";

export type AuthorizationDecision =
  | { allowed: true }
  | {
      allowed: false;
      reason:
        | "EMAIL_NOT_VERIFIED"
        | "ACCOUNT_NOT_ACTIVE"
        | "ROLE_REQUIRED"
        | "SECTION_MEMBERSHIP_REQUIRED"
        | "COURSE_MEMBERSHIP_REQUIRED";
    };
