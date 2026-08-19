import { describe, expect, it } from "vitest";
import { deadlineReminderWindow } from "./policy";

describe("deadline reminder policy", () => {
  const now = new Date("2026-08-19T10:00:00Z");

  it("selects the 72 and 24 hour reminder windows", () => {
    expect(deadlineReminderWindow(new Date("2026-08-21T10:00:00Z"), now)).toBe(
      72,
    );
    expect(deadlineReminderWindow(new Date("2026-08-20T08:00:00Z"), now)).toBe(
      24,
    );
  });

  it("ignores distant and expired deadlines", () => {
    expect(
      deadlineReminderWindow(new Date("2026-08-23T10:00:00Z"), now),
    ).toBeNull();
    expect(
      deadlineReminderWindow(new Date("2026-08-19T09:00:00Z"), now),
    ).toBeNull();
  });
});
