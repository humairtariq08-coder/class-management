import {
  loginSchema,
  registrationSchema,
  roleAssignmentSchema,
} from "./validation";

describe("authentication input validation", () => {
  it("normalizes a valid login email without changing the password", () => {
    const result = loginSchema.parse({
      email: " Student@ClassSync.Test ",
      password: "private value",
    });
    expect(result.email).toBe("student@classsync.test");
    expect(result.password).toBe("private value");
  });

  it("requires a stronger registration password", () => {
    const result = registrationSchema.safeParse({
      fullName: "Areeba Khan",
      registrationNumber: "BSCS-2024-001",
      email: "areeba@classsync.test",
      password: "password",
    });
    expect(result.success).toBe(false);
  });

  it("rejects client-supplied role updates outside the server allowlist", () => {
    const result = roleAssignmentSchema.safeParse({
      userId: "29ced42d-e078-48c8-a35d-0bfc92f63cc8",
      accountState: "ACTIVE",
      roles: ["SUPER_ADMIN"],
      sectionIds: [],
      courseIds: [],
      teachingCourseIds: [],
    });
    expect(result.success).toBe(false);
  });
});
