import type { User } from "@supabase/supabase-js";
import { profileFromSupabaseUser } from "./profile";

function user(overrides: Partial<User> = {}): User {
  return {
    id: "29ced42d-e078-48c8-a35d-0bfc92f63cc8",
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: "2026-08-15T00:00:00.000Z",
    ...overrides,
  };
}

describe("Supabase authorization metadata", () => {
  it("uses app metadata for roles and enrollment", () => {
    const profile = profileFromSupabaseUser(
      user({
        email: "student@classsync.test",
        email_confirmed_at: "2026-08-15T00:01:00.000Z",
        app_metadata: {
          account_status: "ACTIVE",
          roles: ["STUDENT"],
          section_ids: ["bscs-5-a"],
          course_ids: ["database-systems"],
        },
      }),
    );

    expect(profile.accountState).toBe("ACTIVE");
    expect(profile.roles).toEqual(["STUDENT"]);
    expect(profile.sectionIds).toEqual(["bscs-5-a"]);
  });

  it("never accepts client-editable user metadata as authorization", () => {
    const profile = profileFromSupabaseUser(
      user({
        email: "attacker@example.com",
        email_confirmed_at: "2026-08-15T00:01:00.000Z",
        user_metadata: {
          full_name: "Pending Student",
          roles: ["ADMIN"],
          account_status: "ACTIVE",
          section_ids: ["bscs-5-a"],
        },
      }),
    );

    expect(profile.accountState).toBe("PENDING");
    expect(profile.roles).toEqual([]);
    expect(profile.sectionIds).toEqual([]);
  });
});
