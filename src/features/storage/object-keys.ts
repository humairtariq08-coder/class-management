import type { AllowedExtension } from "./policy";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function uuidSegment(value: string): string {
  if (!uuidPattern.test(value)) throw new Error("Invalid storage identifier.");
  return value.toLowerCase();
}

export function resourceObjectKey(input: {
  semesterId: string;
  courseId: string;
  resourceId: string;
  documentId: string;
  extension: AllowedExtension;
}) {
  return [
    "resources",
    uuidSegment(input.semesterId),
    uuidSegment(input.courseId),
    uuidSegment(input.resourceId),
    `${uuidSegment(input.documentId)}.${input.extension}`,
  ].join("/");
}

export function objectKeyBelongsToResource(
  objectKey: string,
  input: { courseId: string; resourceId: string; documentId: string },
) {
  const parts = objectKey.split("/");
  const fileId = parts[4]?.split(".")[0];
  return (
    parts.length === 5 &&
    parts[0] === "resources" &&
    parts[2] === input.courseId.toLowerCase() &&
    parts[3] === input.resourceId.toLowerCase() &&
    fileId === input.documentId.toLowerCase()
  );
}

export function submissionObjectKey(input: {
  semesterId: string;
  courseId: string;
  assignmentId: string;
  studentId: string;
  submissionId: string;
  version: number;
  documentId: string;
  extension: AllowedExtension;
}) {
  if (!Number.isSafeInteger(input.version) || input.version < 1) {
    throw new Error("Invalid submission version.");
  }
  return [
    "submissions",
    uuidSegment(input.semesterId),
    uuidSegment(input.courseId),
    uuidSegment(input.assignmentId),
    uuidSegment(input.studentId),
    uuidSegment(input.submissionId),
    String(input.version),
    `${uuidSegment(input.documentId)}.${input.extension}`,
  ].join("/");
}

export function objectKeyBelongsToSubmission(
  objectKey: string,
  input: {
    courseId: string;
    assignmentId: string;
    studentId: string;
    submissionId: string;
    version: number;
    documentId: string;
  },
) {
  const parts = objectKey.split("/");
  const fileId = parts[7]?.split(".")[0];
  return (
    parts.length === 8 &&
    parts[0] === "submissions" &&
    parts[2] === input.courseId.toLowerCase() &&
    parts[3] === input.assignmentId.toLowerCase() &&
    parts[4] === input.studentId.toLowerCase() &&
    parts[5] === input.submissionId.toLowerCase() &&
    parts[6] === String(input.version) &&
    fileId === input.documentId.toLowerCase()
  );
}
