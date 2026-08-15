import type { AuthorizationProfile } from "./types";
import {
  activeAccountDecision,
  courseAccessDecision,
  sectionAccessDecision,
  workspaceAccessDecision,
} from "./policy";

const student: AuthorizationProfile = {
  id: "29ced42d-e078-48c8-a35d-0bfc92f63cc8",
  email: "student@classsync.test",
  fullName: "Test Student",
  registrationNumber: "BSCS-2024-001",
  accountState: "ACTIVE",
  roles: ["STUDENT"],
  sectionIds: ["bscs-5-a"],
  courseIds: ["database-systems"],
  teachingCourseIds: [],
  emailVerified: true,
};

describe("authorization policy", () => {
  it("denies pending and unverified accounts", () => {
    expect(
      activeAccountDecision({ ...student, accountState: "PENDING" }),
    ).toEqual({ allowed: false, reason: "ACCOUNT_NOT_ACTIVE" });
    expect(activeAccountDecision({ ...student, emailVerified: false })).toEqual(
      { allowed: false, reason: "EMAIL_NOT_VERIFIED" },
    );
  });

  it("enforces section enrollment", () => {
    expect(sectionAccessDecision(student, "bscs-5-a").allowed).toBe(true);
    expect(sectionAccessDecision(student, "another-section")).toEqual({
      allowed: false,
      reason: "SECTION_MEMBERSHIP_REQUIRED",
    });
  });

  it("prevents a student from entering privileged workspaces", () => {
    expect(workspaceAccessDecision(student, "ADMIN").allowed).toBe(false);
    expect(workspaceAccessDecision(student, "TEACHER").allowed).toBe(false);
    expect(workspaceAccessDecision(student, "CR").allowed).toBe(false);
  });

  it("allows only assigned course access for students and teachers", () => {
    expect(courseAccessDecision(student, "database-systems").allowed).toBe(
      true,
    );
    expect(courseAccessDecision(student, "computer-networks").allowed).toBe(
      false,
    );

    const teacher: AuthorizationProfile = {
      ...student,
      roles: ["TEACHER"],
      courseIds: [],
      teachingCourseIds: ["computer-networks"],
    };
    expect(
      courseAccessDecision(teacher, "computer-networks", "teach").allowed,
    ).toBe(true);
    expect(
      courseAccessDecision(teacher, "database-systems", "teach").allowed,
    ).toBe(false);
  });

  it("permits administrators through resource and workspace gates", () => {
    const admin: AuthorizationProfile = { ...student, roles: ["ADMIN"] };
    expect(sectionAccessDecision(admin, "any-section").allowed).toBe(true);
    expect(courseAccessDecision(admin, "any-course", "teach").allowed).toBe(
      true,
    );
    expect(workspaceAccessDecision(admin, "ADMIN").allowed).toBe(true);
  });
});
