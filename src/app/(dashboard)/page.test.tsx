import { render, screen } from "@testing-library/react";
import type { AuthorizationProfile } from "@/features/auth/types";
import { DashboardContent } from "@/features/dashboard/dashboard-content";

const profile: AuthorizationProfile = {
  id: "29ced42d-e078-48c8-a35d-0bfc92f63cc8",
  email: "areeba@classsync.test",
  fullName: "Areeba Khan",
  registrationNumber: "BSCS-2024-001",
  accountState: "ACTIVE",
  roles: ["STUDENT"],
  sectionIds: ["bscs-5-a"],
  courseIds: [],
  teachingCourseIds: [],
  emailVerified: true,
};

describe("student dashboard", () => {
  it("shows the authenticated student greeting and academic context", () => {
    render(
      <DashboardContent
        profile={profile}
        referenceDate={new Date("2026-08-16T09:00:00+05:00")}
      />,
    );
    expect(screen.getByRole("heading", { name: /Areeba/ })).toBeVisible();
    expect(screen.getByText(/BSCS · 5th Semester · Section A/)).toBeVisible();
  });

  it("shows the core information sections", () => {
    render(
      <DashboardContent
        profile={profile}
        referenceDate={new Date("2026-08-16T09:00:00+05:00")}
      />,
    );
    expect(screen.getByText("Next class")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Upcoming deadlines" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Announcements" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Recent resources" }),
    ).toBeVisible();
  });
});
