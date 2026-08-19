import { describe, expect, it } from "vitest";
import {
  objectKeyBelongsToResource,
  objectKeyBelongsToSubmission,
  resourceObjectKey,
  submissionObjectKey,
} from "./object-keys";

const ids = {
  semesterId: "30000000-0000-4000-8000-000000000004",
  courseId: "40000000-0000-4000-8000-000000000001",
  resourceId: "90000000-0000-4000-8000-000000000001",
  documentId: "a0000000-0000-4000-8000-000000000001",
};

describe("private object keys", () => {
  it("uses only UUID scope segments and the validated extension", () => {
    const key = resourceObjectKey({ ...ids, extension: "pdf" });
    expect(key).toBe(
      "resources/30000000-0000-4000-8000-000000000004/40000000-0000-4000-8000-000000000001/90000000-0000-4000-8000-000000000001/a0000000-0000-4000-8000-000000000001.pdf",
    );
    expect(key).not.toContain("lecture-notes");
  });

  it("binds completion to the original course, resource, and document", () => {
    const key = resourceObjectKey({ ...ids, extension: "pdf" });
    expect(objectKeyBelongsToResource(key, ids)).toBe(true);
    expect(
      objectKeyBelongsToResource(key, {
        ...ids,
        courseId: "40000000-0000-4000-8000-000000000002",
      }),
    ).toBe(false);
  });

  it("rejects non-UUID path input", () => {
    expect(() =>
      resourceObjectKey({
        ...ids,
        courseId: "../../other-course",
        extension: "pdf",
      }),
    ).toThrow("Invalid storage identifier");
  });

  it("binds a submission file to student, assignment, version, and receipt scope", () => {
    const submission = {
      semesterId: ids.semesterId,
      courseId: ids.courseId,
      assignmentId: "70000000-0000-4000-8000-000000000001",
      studentId: "10000000-0000-4000-8000-000000000005",
      submissionId: "80000000-0000-4000-8000-000000000001",
      version: 2,
      documentId: ids.documentId,
    };
    const key = submissionObjectKey({ ...submission, extension: "pdf" });
    expect(key).toBe(
      "submissions/30000000-0000-4000-8000-000000000004/40000000-0000-4000-8000-000000000001/70000000-0000-4000-8000-000000000001/10000000-0000-4000-8000-000000000005/80000000-0000-4000-8000-000000000001/2/a0000000-0000-4000-8000-000000000001.pdf",
    );
    expect(objectKeyBelongsToSubmission(key, submission)).toBe(true);
    expect(
      objectKeyBelongsToSubmission(key, { ...submission, version: 3 }),
    ).toBe(false);
  });
});
