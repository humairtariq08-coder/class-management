import { describe, expect, it } from "vitest";
import { gradingInputSchema } from "./validation";

const submissionId = "80000000-0000-4000-8000-000000000003";

describe("grading validation", () => {
  it("requires whole-number marks to publish", () => {
    expect(
      gradingInputSchema.safeParse({
        submissionId,
        intent: "PUBLISH",
        grade: "",
        feedback: "",
      }).success,
    ).toBe(false);
    expect(
      gradingInputSchema.safeParse({
        submissionId,
        intent: "PUBLISH",
        grade: "22.5",
        feedback: "Good work",
      }).success,
    ).toBe(false);
    expect(
      gradingInputSchema.safeParse({
        submissionId,
        intent: "PUBLISH",
        grade: "22",
        feedback: "Good work",
      }).success,
    ).toBe(true);
  });

  it("requires feedback when returning a submission", () => {
    expect(
      gradingInputSchema.safeParse({
        submissionId,
        intent: "RETURN",
        grade: "",
        feedback: "",
      }).success,
    ).toBe(false);
    expect(
      gradingInputSchema.safeParse({
        submissionId,
        intent: "RETURN",
        grade: "",
        feedback: "Please correct the scheduling comparison.",
      }).success,
    ).toBe(true);
  });
});
