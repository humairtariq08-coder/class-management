import { describe, expect, it } from "vitest";
import {
  assignmentInputSchema,
  scheduleExceptionInputSchema,
  scheduleInputSchema,
} from "./validation";

const id = "10000000-0000-4000-8000-000000000001";

describe("academic management validation", () => {
  it("rejects a weekly schedule with reversed times", () => {
    expect(
      scheduleInputSchema.safeParse({
        sectionId: id,
        courseId: id,
        weekday: "MONDAY",
        startTime: "11:00",
        endTime: "10:00",
        room: "C-201",
        classType: "LECTURE",
      }).success,
    ).toBe(false);
  });

  it("requires a recurring source for non-extra schedule changes", () => {
    expect(
      scheduleExceptionInputSchema.safeParse({
        sectionId: id,
        courseId: id,
        affectedDate: "2026-08-20",
        type: "CANCELLED",
        reason: "Faculty meeting",
      }).success,
    ).toBe(false);
  });

  it("rejects deadlines before publication and invalid late windows", () => {
    expect(
      assignmentInputSchema.safeParse({
        courseId: id,
        slug: "invalid-window",
        title: "Invalid window",
        description: "This row must not pass validation.",
        totalMarks: 20,
        publishAt: "2026-08-20T10:00",
        deadline: "2026-08-19T10:00",
        lateAllowed: true,
        lateDeadline: "2026-08-18T10:00",
        state: "PUBLISHED",
      }).success,
    ).toBe(false);
  });
});
