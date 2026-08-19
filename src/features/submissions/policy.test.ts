import { describe, expect, it } from "vitest";
import { MEBIBYTE } from "@/features/storage/policy";
import {
  evaluateSubmissionWindow,
  nextSubmissionVersion,
  submissionStateFor,
  type SubmissionRules,
  validateSubmissionFiles,
} from "./policy";

const rules: SubmissionRules = {
  state: "PUBLISHED",
  publishAt: new Date("2026-08-01T00:00:00Z"),
  deadline: new Date("2026-08-20T18:59:00Z"),
  lateAllowed: true,
  lateDeadline: new Date("2026-08-22T18:59:00Z"),
  allowedFormats: ["application/pdf", "txt"],
  maxFileSizeBytes: 10 * MEBIBYTE,
  multipleFilesAllowed: false,
  resubmissionAllowed: true,
  maxVersions: 3,
};

describe("submission policy", () => {
  it("uses server time to distinguish on-time, late, and closed windows", () => {
    expect(
      evaluateSubmissionWindow(rules, new Date("2026-08-20T18:59:00Z")),
    ).toEqual({ isLate: false });
    expect(
      evaluateSubmissionWindow(rules, new Date("2026-08-21T08:00:00Z")),
    ).toEqual({ isLate: true });
    expect(() =>
      evaluateSubmissionWindow(rules, new Date("2026-08-22T19:00:00Z")),
    ).toThrow("deadline has passed");
    expect(() =>
      evaluateSubmissionWindow(rules, new Date("2026-07-31T23:59:00Z")),
    ).toThrow("not open");
  });

  it("enforces replacement permission and the maximum version count", () => {
    expect(nextSubmissionVersion(null, rules)).toBe(1);
    expect(nextSubmissionVersion(1, rules)).toBe(2);
    expect(() =>
      nextSubmissionVersion(1, { ...rules, resubmissionAllowed: false }),
    ).toThrow("does not allow replacement");
    expect(() => nextSubmissionVersion(3, rules)).toThrow("maximum number");
  });

  it("enforces assignment formats, file size, and multiple-file rules", () => {
    const pdf = {
      name: "answer.pdf",
      contentType: "application/pdf",
      sizeBytes: 2 * MEBIBYTE,
    };
    expect(validateSubmissionFiles([pdf], rules)).toEqual(["pdf"]);
    expect(() =>
      validateSubmissionFiles(
        [{ ...pdf, name: "answer.zip", contentType: "application/zip" }],
        rules,
      ),
    ).toThrow("not allowed for the assignment");
    expect(() =>
      validateSubmissionFiles([{ ...pdf, sizeBytes: 11 * MEBIBYTE }], rules),
    ).toThrow("10 MB or smaller");
    expect(() => validateSubmissionFiles([pdf, pdf], rules)).toThrow(
      "accepts one file",
    );
    expect(
      validateSubmissionFiles([pdf, pdf], {
        ...rules,
        multipleFilesAllowed: true,
      }),
    ).toEqual(["pdf", "pdf"]);
  });

  it("derives the visible state from committed version and late status", () => {
    expect(submissionStateFor(1, false)).toBe("SUBMITTED");
    expect(submissionStateFor(2, false)).toBe("RESUBMITTED");
    expect(submissionStateFor(2, true)).toBe("LATE");
  });
});
