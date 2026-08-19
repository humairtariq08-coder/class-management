import { z } from "zod";
import {
  type AllowedExtension,
  STORAGE_LIMITS,
  validateResourceFileDeclaration,
} from "@/features/storage/policy";

const checksumSchema = z
  .string()
  .regex(/^[a-f0-9]{64}$/i, "Checksum must be SHA-256 hexadecimal.");

export const submissionFileDeclarationSchema = z.object({
  name: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(1).max(160),
  sizeBytes: z.number().int().positive(),
  checksumSha256: checksumSchema.optional(),
});

export const submissionUploadRequestSchema = z.object({
  assignmentId: z.uuid(),
  note: z.string().trim().max(2_000).optional(),
  files: z.array(submissionFileDeclarationSchema).min(1).max(5),
});

export const submissionUploadCompletionSchema = z.object({
  assignmentId: z.uuid(),
  submissionId: z.uuid(),
  version: z.number().int().positive(),
  note: z.string().trim().max(2_000).optional(),
  documentIds: z.array(z.uuid()).min(1).max(5),
});

export const submissionUploadAbandonmentSchema = z.object({
  assignmentId: z.uuid(),
  submissionId: z.uuid(),
  version: z.number().int().positive(),
  documentIds: z.array(z.uuid()).min(1).max(5),
});

export type SubmissionFileDeclaration = z.infer<
  typeof submissionFileDeclarationSchema
>;
export type SubmissionUploadRequest = z.infer<
  typeof submissionUploadRequestSchema
>;
export type SubmissionUploadCompletion = z.infer<
  typeof submissionUploadCompletionSchema
>;

export type SubmissionRules = {
  state: "DRAFT" | "SCHEDULED" | "PUBLISHED" | "CLOSED" | "ARCHIVED";
  publishAt: Date | null;
  deadline: Date;
  lateAllowed: boolean;
  lateDeadline: Date | null;
  allowedFormats: string[];
  maxFileSizeBytes: number;
  multipleFilesAllowed: boolean;
  resubmissionAllowed: boolean;
  maxVersions: number;
};

export class SubmissionPolicyError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SubmissionPolicyError";
    this.code = code;
  }
}

export function evaluateSubmissionWindow(rules: SubmissionRules, now: Date) {
  if (
    rules.state !== "PUBLISHED" ||
    (rules.publishAt && now < rules.publishAt)
  ) {
    throw new SubmissionPolicyError(
      "ASSIGNMENT_NOT_OPEN",
      "This assignment is not open for submissions.",
    );
  }
  if (now <= rules.deadline) return { isLate: false };
  if (rules.lateAllowed && rules.lateDeadline && now <= rules.lateDeadline) {
    return { isLate: true };
  }
  throw new SubmissionPolicyError(
    "SUBMISSION_DEADLINE_PASSED",
    "The server-enforced submission deadline has passed.",
  );
}

export function nextSubmissionVersion(
  activeVersion: number | null,
  rules: Pick<SubmissionRules, "resubmissionAllowed" | "maxVersions">,
) {
  if (activeVersion === null) return 1;
  if (!rules.resubmissionAllowed) {
    throw new SubmissionPolicyError(
      "RESUBMISSION_DISABLED",
      "This assignment does not allow replacement submissions.",
    );
  }
  if (activeVersion >= rules.maxVersions) {
    throw new SubmissionPolicyError(
      "VERSION_LIMIT_REACHED",
      "The maximum number of submission versions has been reached.",
    );
  }
  return activeVersion + 1;
}

function formatAllowed(
  extension: AllowedExtension,
  contentType: string,
  allowedFormats: readonly string[],
) {
  if (allowedFormats.length === 0) return true;
  const normalized = new Set(
    allowedFormats.map((value) =>
      value.trim().toLowerCase().replace(/^\./, ""),
    ),
  );
  return normalized.has(extension) || normalized.has(contentType.toLowerCase());
}

export function validateSubmissionFiles(
  files: readonly SubmissionFileDeclaration[],
  rules: Pick<
    SubmissionRules,
    "allowedFormats" | "maxFileSizeBytes" | "multipleFilesAllowed"
  >,
) {
  if (files.length === 0 || files.length > 5) {
    throw new SubmissionPolicyError(
      "INVALID_FILE_COUNT",
      "Select between one and five files.",
    );
  }
  if (!rules.multipleFilesAllowed && files.length !== 1) {
    throw new SubmissionPolicyError(
      "MULTIPLE_FILES_DISABLED",
      "This assignment accepts one file per submission version.",
    );
  }
  const maximum = Math.min(rules.maxFileSizeBytes, STORAGE_LIMITS.submission);
  return files.map((file) => {
    if (file.sizeBytes > maximum) {
      throw new SubmissionPolicyError(
        "FILE_TOO_LARGE",
        `Each submission file must be ${Math.floor(maximum / 1024 / 1024)} MB or smaller.`,
      );
    }
    let extension: AllowedExtension;
    try {
      extension = validateResourceFileDeclaration(file);
    } catch (error) {
      throw new SubmissionPolicyError(
        "INVALID_SUBMISSION_FILE",
        error instanceof Error ? error.message : "The file is not supported.",
      );
    }
    if (!formatAllowed(extension, file.contentType, rules.allowedFormats)) {
      throw new SubmissionPolicyError(
        "FORMAT_NOT_ALLOWED",
        "This file type is not allowed for the assignment.",
      );
    }
    return extension;
  });
}

export function submissionStateFor(version: number, isLate: boolean) {
  if (isLate) return "LATE" as const;
  return version === 1 ? ("SUBMITTED" as const) : ("RESUBMITTED" as const);
}
