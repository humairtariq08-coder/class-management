import { z } from "zod";

export const resourceCategories = [
  "SYLLABUS",
  "LECTURE_SLIDES",
  "NOTES",
  "LAB_MANUAL",
  "BOOK",
  "PAST_PAPER",
  "ASSIGNMENT_MATERIAL",
  "USEFUL_LINK",
  "OTHER",
] as const;

export const MEBIBYTE = 1024 * 1024;
export const GIBIBYTE = 1024 * MEBIBYTE;

export const STORAGE_LIMITS = {
  profileImage: 2 * MEBIBYTE,
  syllabus: 10 * MEBIBYTE,
  assignmentQuestion: 20 * MEBIBYTE,
  submission: 30 * MEBIBYTE,
  resource: 50 * MEBIBYTE,
  studentSemester: 500 * MEBIBYTE,
  courseResources: 5 * GIBIBYTE,
} as const;

export const allowedFileTypes = {
  pdf: ["application/pdf"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  pptx: [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  csv: ["text/csv", "application/csv"],
  txt: ["text/plain"],
  zip: ["application/zip", "application/x-zip-compressed"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  png: ["image/png"],
  webp: ["image/webp"],
} as const;

export type AllowedExtension = keyof typeof allowedFileTypes;

const blockedExtensions = new Set([
  "apk",
  "bat",
  "cmd",
  "com",
  "dll",
  "exe",
  "html",
  "htm",
  "jar",
  "js",
  "mjs",
  "msi",
  "sh",
]);

const checksumSchema = z
  .string()
  .regex(/^[a-f0-9]{64}$/i, "Checksum must be SHA-256 hexadecimal.");

export const resourceUploadRequestSchema = z.object({
  courseId: z.uuid(),
  title: z.string().trim().min(1).max(220),
  description: z.string().trim().max(2_000).optional(),
  category: z.enum(resourceCategories),
  file: z.object({
    name: z.string().trim().min(1).max(255),
    contentType: z.string().trim().min(1).max(160),
    sizeBytes: z.number().int().positive(),
    checksumSha256: checksumSchema.optional(),
  }),
});

export const resourceUploadCompletionSchema = z.object({
  documentId: z.uuid(),
  resourceId: z.uuid(),
  courseId: z.uuid(),
  title: z.string().trim().min(1).max(220),
  description: z.string().trim().max(2_000).optional(),
  category: z.enum(resourceCategories),
});

export const uploadAbandonmentSchema = z.object({
  documentId: z.uuid(),
  resourceId: z.uuid(),
  courseId: z.uuid(),
});

export type ResourceUploadRequest = z.infer<typeof resourceUploadRequestSchema>;
export type ResourceUploadCompletion = z.infer<
  typeof resourceUploadCompletionSchema
>;

export class StoragePolicyError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "StoragePolicyError";
    this.code = code;
  }
}

export function extensionFromName(fileName: string): string {
  const normalized = fileName.trim().toLowerCase();
  const lastDot = normalized.lastIndexOf(".");
  return lastDot > -1 ? normalized.slice(lastDot + 1) : "";
}

export function normalizeOriginalName(fileName: string): string {
  const leaf = fileName.replaceAll("\\", "/").split("/").at(-1) ?? "file";
  const cleaned = leaf.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (cleaned || "file").slice(0, 255);
}

export function validateResourceFileDeclaration(file: {
  name: string;
  contentType: string;
  sizeBytes: number;
}): AllowedExtension {
  const extension = extensionFromName(file.name);
  if (blockedExtensions.has(extension)) {
    throw new StoragePolicyError(
      "BLOCKED_EXTENSION",
      "Executable, script, and HTML files are not allowed.",
    );
  }
  if (!(extension in allowedFileTypes)) {
    throw new StoragePolicyError(
      "UNSUPPORTED_EXTENSION",
      "This file extension is not supported.",
    );
  }
  if (file.sizeBytes > STORAGE_LIMITS.resource) {
    throw new StoragePolicyError(
      "FILE_TOO_LARGE",
      "Course resources must be 50 MB or smaller.",
    );
  }
  const acceptedMimeTypes = allowedFileTypes[extension as AllowedExtension];
  if (!(acceptedMimeTypes as readonly string[]).includes(file.contentType)) {
    throw new StoragePolicyError(
      "MIME_MISMATCH",
      "The declared file type does not match its extension.",
    );
  }
  return extension as AllowedExtension;
}

export function contentTypeForUpload(fileName: string, declaredType: string) {
  const extension = extensionFromName(fileName);
  if (!(extension in allowedFileTypes)) return declaredType;
  if (declaredType && declaredType !== "application/octet-stream") {
    return declaredType;
  }
  return allowedFileTypes[extension as AllowedExtension][0];
}

function startsWith(bytes: Uint8Array, expected: readonly number[]) {
  return expected.every((value, index) => bytes[index] === value);
}

export function signatureMatches(
  extension: AllowedExtension,
  bytes: Uint8Array,
): boolean {
  if (extension === "pdf") return startsWith(bytes, [0x25, 0x50, 0x44, 0x46]);
  if (["docx", "pptx", "xlsx", "zip"].includes(extension)) {
    return (
      startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
      startsWith(bytes, [0x50, 0x4b, 0x05, 0x06]) ||
      startsWith(bytes, [0x50, 0x4b, 0x07, 0x08])
    );
  }
  if (extension === "jpg" || extension === "jpeg") {
    return startsWith(bytes, [0xff, 0xd8, 0xff]);
  }
  if (extension === "png") {
    return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }
  if (extension === "webp") {
    return (
      startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  if (extension === "txt" || extension === "csv") {
    return bytes.length > 0 && !bytes.includes(0);
  }
  return false;
}

export type QuotaState = "NORMAL" | "WARNING" | "CRITICAL" | "EXHAUSTED";

export function quotaState(usedBytes: number, limitBytes: number): QuotaState {
  if (limitBytes <= 0 || usedBytes >= limitBytes) return "EXHAUSTED";
  const ratio = usedBytes / limitBytes;
  if (ratio >= 0.95) return "CRITICAL";
  if (ratio >= 0.8) return "WARNING";
  return "NORMAL";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = units[0]!;
  for (let index = 1; value >= 1024 && index < units.length; index += 1) {
    value /= 1024;
    unit = units[index]!;
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${unit}`;
}
