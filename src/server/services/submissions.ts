import "server-only";

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import {
  evaluateSubmissionWindow,
  nextSubmissionVersion,
  type SubmissionRules,
  type SubmissionUploadCompletion,
  type SubmissionUploadRequest,
  SubmissionPolicyError,
  submissionStateFor,
  validateSubmissionFiles,
} from "@/features/submissions/policy";
import {
  objectKeyBelongsToSubmission,
  submissionObjectKey,
} from "@/features/storage/object-keys";
import {
  type AllowedExtension,
  extensionFromName,
  normalizeOriginalName,
  quotaState,
  signatureMatches,
  STORAGE_LIMITS,
} from "@/features/storage/policy";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import {
  assignments,
  auditLogs,
  courseEnrollments,
  courses,
  documents,
  profiles,
  notifications,
  storageQuotas,
  submissions,
  submissionVersionDocuments,
  submissionVersions,
} from "@/lib/database/schema";
import { getR2Environment } from "@/lib/r2/environment";
import {
  createPresignedUpload,
  inspectObject,
  readObjectPrefix,
} from "@/lib/r2/operations";
import {
  getActorAccess,
  isCourseTeacher,
} from "@/server/repositories/academic";
import { StorageServiceError } from "./storage";

const maximumFilesPerVersion = 5;
const pendingUploadRateLimit = 10;

type AssignmentRecord = SubmissionRules & {
  id: string;
  courseId: string;
  semesterId: string;
  title: string;
};

function submissionError(error: unknown): never {
  if (error instanceof StorageServiceError) throw error;
  if (error instanceof SubmissionPolicyError) {
    throw new StorageServiceError(error.code, error.message, 409);
  }
  throw new StorageServiceError(
    "SUBMISSION_UNAVAILABLE",
    "The submission service is temporarily unavailable.",
    503,
  );
}

async function assignmentRecord(
  db: ClassSyncDatabase,
  assignmentId: string,
): Promise<AssignmentRecord> {
  const [record] = await db
    .select({
      id: assignments.id,
      courseId: assignments.courseId,
      semesterId: courses.semesterId,
      title: assignments.title,
      state: assignments.state,
      publishAt: assignments.publishAt,
      deadline: assignments.deadline,
      lateAllowed: assignments.lateAllowed,
      lateDeadline: assignments.lateDeadline,
      allowedFormats: assignments.allowedFormats,
      maxFileSizeBytes: assignments.maxFileSizeBytes,
      multipleFilesAllowed: assignments.multipleFilesAllowed,
      resubmissionAllowed: assignments.resubmissionAllowed,
      maxVersions: assignments.maxVersions,
    })
    .from(assignments)
    .innerJoin(courses, eq(courses.id, assignments.courseId))
    .where(eq(assignments.id, assignmentId))
    .limit(1);
  if (!record) {
    throw new StorageServiceError(
      "ASSIGNMENT_NOT_FOUND",
      "Assignment not found.",
      404,
    );
  }
  return record;
}

async function requireStudentEnrollment(
  db: ClassSyncDatabase,
  studentId: string,
  courseId: string,
) {
  const [access, enrollment] = await Promise.all([
    getActorAccess(db, studentId),
    db
      .select({ courseId: courseEnrollments.courseId })
      .from(courseEnrollments)
      .where(
        and(
          eq(courseEnrollments.courseId, courseId),
          eq(courseEnrollments.studentId, studentId),
          eq(courseEnrollments.state, "ACTIVE"),
        ),
      )
      .limit(1),
  ]);
  if (
    !access.active ||
    (!access.roles.has("STUDENT") && !access.roles.has("CR")) ||
    enrollment.length === 0
  ) {
    throw new StorageServiceError(
      "SUBMISSION_FORBIDDEN",
      "You are not enrolled in this assignment's course.",
      403,
    );
  }
}

async function requireSubmissionReviewer(
  db: ClassSyncDatabase,
  actorId: string,
  courseId: string,
) {
  const access = await getActorAccess(db, actorId);
  if (!access.active) {
    throw new StorageServiceError(
      "ACTIVE_PROFILE_REQUIRED",
      "An active profile is required.",
      403,
    );
  }
  if (access.roles.has("ADMIN")) return;
  if (
    access.roles.has("TEACHER") &&
    (await isCourseTeacher(db, actorId, courseId))
  ) {
    return;
  }
  throw new StorageServiceError(
    "SUBMISSION_REVIEW_FORBIDDEN",
    "Only an assigned teacher can review these submissions.",
    403,
  );
}

async function studentSemesterUsage(
  db: ClassSyncDatabase,
  studentId: string,
  semesterId: string,
) {
  const [row] = await db
    .select({
      bytes: sql<number>`coalesce(sum(${documents.sizeBytes}), 0)::bigint`,
    })
    .from(documents)
    .where(
      and(
        eq(documents.ownerId, studentId),
        like(
          documents.objectKey,
          `submissions/${semesterId.toLowerCase()}/%/%/${studentId.toLowerCase()}/%`,
        ),
        inArray(documents.lifecycle, [
          "ACTIVE",
          "READ_ONLY",
          "ARCHIVED",
          "QUARANTINED",
        ]),
      ),
    );
  return Number(row?.bytes ?? 0);
}

async function studentQuota(db: ClassSyncDatabase, studentId: string) {
  const [row] = await db
    .select({ limitBytes: storageQuotas.limitBytes })
    .from(storageQuotas)
    .where(eq(storageQuotas.profileId, studentId))
    .limit(1);
  return row?.limitBytes ?? STORAGE_LIMITS.studentSemester;
}

async function enforcePendingRateLimit(
  db: ClassSyncDatabase,
  studentId: string,
  requestedFiles: number,
) {
  const since = new Date(Date.now() - 60_000);
  const [row] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(documents)
    .where(
      and(
        eq(documents.ownerId, studentId),
        eq(documents.scanResult, "PENDING_UPLOAD"),
        like(documents.objectKey, "submissions/%"),
        sql`${documents.createdAt} >= ${since}`,
      ),
    );
  if (Number(row?.value ?? 0) + requestedFiles > pendingUploadRateLimit) {
    throw new StorageServiceError(
      "UPLOAD_RATE_LIMITED",
      "Too many submission files were requested. Wait one minute and retry.",
      429,
    );
  }
}

function expectedChecksumBase64(checksumHex: string | null) {
  return checksumHex
    ? Buffer.from(checksumHex, "hex").toString("base64")
    : null;
}

async function existingSubmission(
  db: ClassSyncDatabase,
  assignmentId: string,
  studentId: string,
) {
  const [record] = await db
    .select()
    .from(submissions)
    .where(
      and(
        eq(submissions.assignmentId, assignmentId),
        eq(submissions.studentId, studentId),
      ),
    )
    .limit(1);
  return record;
}

export async function beginSubmissionUpload(
  db: ClassSyncDatabase,
  studentId: string,
  input: SubmissionUploadRequest,
) {
  try {
    if (input.files.length > maximumFilesPerVersion) {
      throw new SubmissionPolicyError(
        "INVALID_FILE_COUNT",
        "Select no more than five files.",
      );
    }
    const environment = getR2Environment();
    const signedAt = new Date();
    let assignment!: AssignmentRecord;
    let submissionId = "";
    let version = 0;
    let usedBytes = 0;
    let limitBytes = STORAGE_LIMITS.studentSemester;
    let pendingDocuments: Array<{
      documentId: string;
      objectKey: string;
      contentType: string;
      sizeBytes: number;
      checksumSha256?: string;
    }> = [];

    await db.transaction(async (tx) => {
      await tx
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.id, studentId))
        .for("update");
      const transactionDb = tx as unknown as ClassSyncDatabase;
      assignment = await assignmentRecord(transactionDb, input.assignmentId);
      await requireStudentEnrollment(
        transactionDb,
        studentId,
        assignment.courseId,
      );
      evaluateSubmissionWindow(assignment, signedAt);
      const current = await existingSubmission(
        transactionDb,
        input.assignmentId,
        studentId,
      );
      version = nextSubmissionVersion(
        current?.activeVersion ?? null,
        assignment,
      );
      const extensions = validateSubmissionFiles(input.files, assignment);
      await enforcePendingRateLimit(
        transactionDb,
        studentId,
        input.files.length,
      );
      usedBytes = await studentSemesterUsage(
        transactionDb,
        studentId,
        assignment.semesterId,
      );
      limitBytes = await studentQuota(transactionDb, studentId);
      const requestedBytes = input.files.reduce(
        (total, file) => total + file.sizeBytes,
        0,
      );
      if (usedBytes + requestedBytes > limitBytes) {
        throw new StorageServiceError(
          "STUDENT_QUOTA_EXCEEDED",
          "Your semester submission storage quota has been reached.",
          409,
        );
      }
      submissionId = current?.id ?? randomUUID();
      pendingDocuments = input.files.map((file, index) => {
        const documentId = randomUUID();
        return {
          documentId,
          objectKey: submissionObjectKey({
            semesterId: assignment.semesterId,
            courseId: assignment.courseId,
            assignmentId: assignment.id,
            studentId,
            submissionId,
            version,
            documentId,
            extension: extensions[index]!,
          }),
          contentType: file.contentType,
          sizeBytes: file.sizeBytes,
          ...(file.checksumSha256
            ? { checksumSha256: file.checksumSha256.toLowerCase() }
            : {}),
        };
      });
      await tx.insert(documents).values(
        pendingDocuments.map((document, index) => ({
          id: document.documentId,
          ownerId: studentId,
          provider: "R2",
          bucket: environment.R2_BUCKET_NAME,
          objectKey: document.objectKey,
          originalName: normalizeOriginalName(input.files[index]!.name),
          contentType: document.contentType,
          sizeBytes: document.sizeBytes,
          checksumSha256: document.checksumSha256,
          lifecycle: "QUARANTINED" as const,
          scanResult: "PENDING_UPLOAD",
        })),
      );
    });

    try {
      const signedUploads = await Promise.all(
        pendingDocuments.map(async (document) => {
          const signed = await createPresignedUpload({
            objectKey: document.objectKey,
            contentType: document.contentType,
            sizeBytes: document.sizeBytes,
            ...(document.checksumSha256
              ? { checksumSha256: document.checksumSha256 }
              : {}),
          });
          return {
            documentId: document.documentId,
            uploadUrl: signed.url,
            expiresIn: signed.expiresIn,
            requiredHeaders: {
              "content-type": document.contentType,
              ...(signed.checksumBase64
                ? { "x-amz-checksum-sha256": signed.checksumBase64 }
                : {}),
            },
          };
        }),
      );
      const reservedBytes = input.files.reduce(
        (total, file) => total + file.sizeBytes,
        0,
      );
      return {
        assignmentId: assignment.id,
        courseId: assignment.courseId,
        submissionId,
        version,
        uploads: signedUploads,
        quota: {
          usedBytes,
          reservedBytes,
          limitBytes,
          state: quotaState(usedBytes + reservedBytes, limitBytes),
        },
      };
    } catch {
      await db
        .update(documents)
        .set({
          lifecycle: "PENDING_DELETION",
          scanResult: "SIGNING_FAILED",
          updatedAt: new Date(),
        })
        .where(
          inArray(
            documents.id,
            pendingDocuments.map(({ documentId }) => documentId),
          ),
        );
      throw new StorageServiceError(
        "UPLOAD_SIGNING_FAILED",
        "The private submission upload could not be prepared. Please retry.",
        503,
      );
    }
  } catch (error) {
    submissionError(error);
  }
}

async function pendingSubmissionDocuments(
  db: ClassSyncDatabase,
  studentId: string,
  courseId: string,
  input: SubmissionUploadCompletion,
) {
  const environment = getR2Environment();
  const rows = await db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.ownerId, studentId),
        inArray(documents.id, input.documentIds),
      ),
    );
  if (
    rows.length !== input.documentIds.length ||
    rows.some(
      (document) =>
        !objectKeyBelongsToSubmission(document.objectKey, {
          courseId,
          assignmentId: input.assignmentId,
          studentId,
          submissionId: input.submissionId,
          version: input.version,
          documentId: document.id,
        }) ||
        document.provider !== "R2" ||
        document.bucket !== environment.R2_BUCKET_NAME ||
        document.lifecycle !== "QUARANTINED" ||
        document.scanResult !== "PENDING_UPLOAD",
    )
  ) {
    throw new StorageServiceError(
      "UPLOAD_SCOPE_MISMATCH",
      "The uploaded files do not match this submission attempt.",
      409,
    );
  }
  return rows;
}

async function findCompletedVersionByDocuments(
  db: ClassSyncDatabase,
  studentId: string,
  input: SubmissionUploadCompletion,
) {
  const rows = await db
    .select({
      versionId: submissionVersions.id,
      submissionId: submissions.id,
      version: submissionVersions.version,
      documentId: submissionVersionDocuments.documentId,
    })
    .from(submissionVersionDocuments)
    .innerJoin(
      submissionVersions,
      eq(submissionVersions.id, submissionVersionDocuments.submissionVersionId),
    )
    .innerJoin(submissions, eq(submissions.id, submissionVersions.submissionId))
    .where(
      and(
        eq(submissions.studentId, studentId),
        eq(submissions.assignmentId, input.assignmentId),
        inArray(submissionVersionDocuments.documentId, input.documentIds),
      ),
    );
  if (rows.length === 0) return null;
  const first = rows[0]!;
  if (
    rows.length !== input.documentIds.length ||
    rows.some(
      (row) =>
        row.versionId !== first.versionId ||
        row.submissionId !== input.submissionId ||
        row.version !== input.version,
    )
  ) {
    throw new StorageServiceError(
      "SUBMISSION_ALREADY_CLAIMED",
      "One or more files already belong to another submission version.",
      409,
    );
  }
  return first.versionId;
}

export async function getSubmissionReceipt(
  db: ClassSyncDatabase,
  actorId: string,
  submissionId: string,
  version?: number,
) {
  try {
    const versionCondition = version
      ? eq(submissionVersions.version, version)
      : eq(submissionVersions.version, submissions.activeVersion);
    const rows = await db
      .select({
        receiptId: submissionVersions.id,
        submissionId: submissions.id,
        studentId: submissions.studentId,
        studentName: profiles.fullName,
        registrationNumber: profiles.registrationNumber,
        assignmentId: assignments.id,
        assignmentTitle: assignments.title,
        courseId: courses.id,
        courseCode: courses.code,
        version: submissionVersions.version,
        submittedAt: submissionVersions.submittedAt,
        isLate: submissionVersions.isLate,
        documentId: documents.id,
        originalName: documents.originalName,
        contentType: documents.contentType,
        sizeBytes: documents.sizeBytes,
        checksumSha256: documents.checksumSha256,
      })
      .from(submissionVersions)
      .innerJoin(
        submissions,
        eq(submissions.id, submissionVersions.submissionId),
      )
      .innerJoin(assignments, eq(assignments.id, submissions.assignmentId))
      .innerJoin(courses, eq(courses.id, assignments.courseId))
      .innerJoin(profiles, eq(profiles.id, submissions.studentId))
      .innerJoin(
        submissionVersionDocuments,
        eq(
          submissionVersionDocuments.submissionVersionId,
          submissionVersions.id,
        ),
      )
      .innerJoin(
        documents,
        eq(documents.id, submissionVersionDocuments.documentId),
      )
      .where(and(eq(submissions.id, submissionId), versionCondition));
    if (rows.length === 0) {
      throw new StorageServiceError(
        "RECEIPT_NOT_FOUND",
        "Submission receipt not found.",
        404,
      );
    }
    const first = rows[0]!;
    if (actorId !== first.studentId) {
      await requireSubmissionReviewer(db, actorId, first.courseId);
    }
    return {
      receiptId: first.receiptId,
      submissionId: first.submissionId,
      student: {
        id: first.studentId,
        name: first.studentName,
        registrationNumber: first.registrationNumber,
      },
      assignment: {
        id: first.assignmentId,
        title: first.assignmentTitle,
        courseCode: first.courseCode,
      },
      version: first.version,
      submittedAt: first.submittedAt.toISOString(),
      timing: first.isLate ? ("LATE" as const) : ("ON_TIME" as const),
      files: rows.map((row) => ({
        documentId: row.documentId,
        originalName: row.originalName,
        contentType: row.contentType,
        sizeBytes: row.sizeBytes,
        checksumSha256: row.checksumSha256,
      })),
    };
  } catch (error) {
    submissionError(error);
  }
}

export async function completeSubmissionUpload(
  db: ClassSyncDatabase,
  studentId: string,
  input: SubmissionUploadCompletion,
) {
  try {
    const duplicateReceipt = await findCompletedVersionByDocuments(
      db,
      studentId,
      input,
    );
    if (duplicateReceipt) {
      return {
        receipt: await getSubmissionReceipt(
          db,
          studentId,
          input.submissionId,
          input.version,
        ),
        alreadyCompleted: true,
      };
    }
    const assignment = await assignmentRecord(db, input.assignmentId);
    await requireStudentEnrollment(db, studentId, assignment.courseId);
    const pending = await pendingSubmissionDocuments(
      db,
      studentId,
      assignment.courseId,
      input,
    );
    validateSubmissionFiles(
      pending.map((document) => ({
        name: document.originalName,
        contentType: document.contentType,
        sizeBytes: document.sizeBytes,
        ...(document.checksumSha256
          ? { checksumSha256: document.checksumSha256 }
          : {}),
      })),
      assignment,
    );
    const verification = await Promise.all(
      pending.map(async (document) => {
        const [head, prefix] = await Promise.all([
          inspectObject(document.objectKey),
          readObjectPrefix(document.objectKey),
        ]);
        const checksum = expectedChecksumBase64(document.checksumSha256);
        return (
          head.ContentLength === document.sizeBytes &&
          head.ContentType === document.contentType &&
          (!checksum || head.ChecksumSHA256 === checksum) &&
          signatureMatches(
            extensionFromName(document.originalName) as AllowedExtension,
            prefix,
          )
        );
      }),
    );
    if (verification.some((valid) => !valid)) {
      await db
        .update(documents)
        .set({
          lifecycle: "QUARANTINED",
          scanResult: "VALIDATION_REJECTED",
          updatedAt: new Date(),
        })
        .where(inArray(documents.id, input.documentIds));
      throw new StorageServiceError(
        "UPLOADED_OBJECT_REJECTED",
        "The uploaded submission did not pass server verification.",
        422,
      );
    }

    const transactionResult = await db.transaction(async (tx) => {
      await tx
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.id, studentId))
        .for("update");
      const transactionDb = tx as unknown as ClassSyncDatabase;
      const completed = await findCompletedVersionByDocuments(
        transactionDb,
        studentId,
        input,
      );
      if (completed) return { receiptId: completed, alreadyCompleted: true };

      const currentAssignment = await assignmentRecord(
        transactionDb,
        input.assignmentId,
      );
      await requireStudentEnrollment(
        transactionDb,
        studentId,
        currentAssignment.courseId,
      );
      const completedAt = new Date();
      const { isLate } = evaluateSubmissionWindow(
        currentAssignment,
        completedAt,
      );
      const current = await existingSubmission(
        transactionDb,
        input.assignmentId,
        studentId,
      );
      const expectedVersion = nextSubmissionVersion(
        current?.activeVersion ?? null,
        currentAssignment,
      );
      if (expectedVersion !== input.version) {
        throw new StorageServiceError(
          "SUBMISSION_VERSION_CONFLICT",
          "A newer submission attempt already completed. Refresh and retry.",
          409,
        );
      }
      if (current && current.id !== input.submissionId) {
        throw new StorageServiceError(
          "SUBMISSION_ID_CONFLICT",
          "This upload no longer matches the active submission.",
          409,
        );
      }
      const receiptId = randomUUID();
      const state = submissionStateFor(input.version, isLate);
      if (current) {
        await tx
          .update(submissions)
          .set({
            state,
            activeVersion: input.version,
            submittedAt: completedAt,
            updatedAt: completedAt,
          })
          .where(eq(submissions.id, current.id));
      } else {
        await tx.insert(submissions).values({
          id: input.submissionId,
          assignmentId: input.assignmentId,
          studentId,
          state,
          activeVersion: input.version,
          submittedAt: completedAt,
        });
      }
      await tx.insert(submissionVersions).values({
        id: receiptId,
        submissionId: input.submissionId,
        version: input.version,
        note: input.note,
        submittedAt: completedAt,
        isLate,
      });
      await tx.insert(submissionVersionDocuments).values(
        input.documentIds.map((documentId, index) => ({
          submissionVersionId: receiptId,
          documentId,
          sortOrder: index,
        })),
      );
      await tx
        .update(documents)
        .set({
          lifecycle: "ACTIVE",
          scanResult: "SIGNATURE_VERIFIED",
          updatedAt: completedAt,
        })
        .where(inArray(documents.id, input.documentIds));
      await tx.insert(auditLogs).values({
        eventType:
          input.version === 1 ? "SUBMISSION_CREATED" : "SUBMISSION_REPLACED",
        actorId: studentId,
        targetType: "submission",
        targetId: input.submissionId,
        metadata: {
          assignmentId: input.assignmentId,
          receiptId,
          version: input.version,
          isLate,
          fileCount: input.documentIds.length,
        },
      });
      await tx
        .insert(notifications)
        .values({
          recipientId: studentId,
          type: "SUBMISSION_CONFIRMED",
          title: "Submission confirmed",
          body: `${currentAssignment.title} version ${input.version} was received.`,
          href: `/submissions/${input.submissionId}/receipt?version=${input.version}`,
          dedupeKey: `submission-confirmed:${receiptId}`,
          deliveryState: "SENT",
          createdAt: completedAt,
        })
        .onConflictDoNothing();
      return { receiptId, alreadyCompleted: false };
    });

    return {
      receipt: await getSubmissionReceipt(
        db,
        studentId,
        input.submissionId,
        input.version,
      ),
      alreadyCompleted: transactionResult.alreadyCompleted,
    };
  } catch (error) {
    submissionError(error);
  }
}

export async function abandonSubmissionUpload(
  db: ClassSyncDatabase,
  studentId: string,
  input: {
    assignmentId: string;
    submissionId: string;
    version: number;
    documentIds: string[];
  },
) {
  try {
    const assignment = await assignmentRecord(db, input.assignmentId);
    await requireStudentEnrollment(db, studentId, assignment.courseId);
    const rows = await db
      .select({
        id: documents.id,
        objectKey: documents.objectKey,
        lifecycle: documents.lifecycle,
        scanResult: documents.scanResult,
      })
      .from(documents)
      .where(
        and(
          eq(documents.ownerId, studentId),
          inArray(documents.id, input.documentIds),
        ),
      );
    if (
      rows.length !== input.documentIds.length ||
      rows.some(
        (document) =>
          !objectKeyBelongsToSubmission(document.objectKey, {
            courseId: assignment.courseId,
            assignmentId: input.assignmentId,
            studentId,
            submissionId: input.submissionId,
            version: input.version,
            documentId: document.id,
          }) ||
          document.lifecycle !== "QUARANTINED" ||
          document.scanResult !== "PENDING_UPLOAD",
      )
    ) {
      throw new StorageServiceError(
        "UPLOAD_NOT_FOUND",
        "The pending submission upload was not found.",
        404,
      );
    }
    await db
      .update(documents)
      .set({
        lifecycle: "PENDING_DELETION",
        scanResult: "UPLOAD_ABANDONED",
        updatedAt: new Date(),
      })
      .where(inArray(documents.id, input.documentIds));
    await db.insert(auditLogs).values({
      eventType: "SUBMISSION_UPLOAD_ABANDONED",
      actorId: studentId,
      targetType: "submission",
      targetId: input.submissionId,
      metadata: {
        assignmentId: input.assignmentId,
        version: input.version,
        fileCount: input.documentIds.length,
      },
    });
  } catch (error) {
    submissionError(error);
  }
}

function csvCell(value: string | number | boolean | null | undefined) {
  const text = value === null || value === undefined ? "" : String(value);
  const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

export async function getSubmissionMetadataCsv(
  db: ClassSyncDatabase,
  actorId: string,
  assignmentId: string,
) {
  try {
    const assignment = await assignmentRecord(db, assignmentId);
    await requireSubmissionReviewer(db, actorId, assignment.courseId);
    const rows = await db
      .select({
        submissionId: submissions.id,
        state: submissions.state,
        studentName: profiles.fullName,
        registrationNumber: profiles.registrationNumber,
        version: submissionVersions.version,
        receiptId: submissionVersions.id,
        submittedAt: submissionVersions.submittedAt,
        isLate: submissionVersions.isLate,
        originalName: documents.originalName,
        sizeBytes: documents.sizeBytes,
        checksumSha256: documents.checksumSha256,
      })
      .from(submissions)
      .innerJoin(profiles, eq(profiles.id, submissions.studentId))
      .leftJoin(
        submissionVersions,
        and(
          eq(submissionVersions.submissionId, submissions.id),
          eq(submissionVersions.version, submissions.activeVersion),
        ),
      )
      .leftJoin(
        submissionVersionDocuments,
        eq(
          submissionVersionDocuments.submissionVersionId,
          submissionVersions.id,
        ),
      )
      .leftJoin(
        documents,
        eq(documents.id, submissionVersionDocuments.documentId),
      )
      .where(eq(submissions.assignmentId, assignmentId));

    const grouped = new Map<
      string,
      (typeof rows)[number] & {
        files: string[];
        checksums: string[];
        totalBytes: number;
      }
    >();
    for (const row of rows) {
      const existing = grouped.get(row.submissionId);
      if (existing) {
        if (row.originalName) existing.files.push(row.originalName);
        if (row.checksumSha256) existing.checksums.push(row.checksumSha256);
        existing.totalBytes += Number(row.sizeBytes ?? 0);
      } else {
        grouped.set(row.submissionId, {
          ...row,
          files: row.originalName ? [row.originalName] : [],
          checksums: row.checksumSha256 ? [row.checksumSha256] : [],
          totalBytes: Number(row.sizeBytes ?? 0),
        });
      }
    }
    const header = [
      "receipt_id",
      "submission_id",
      "student_name",
      "registration_number",
      "state",
      "version",
      "submitted_at_utc",
      "timing",
      "file_count",
      "total_bytes",
      "filenames",
      "sha256_checksums",
    ];
    const body = Array.from(grouped.values()).map((row) =>
      [
        row.receiptId,
        row.submissionId,
        row.studentName,
        row.registrationNumber,
        row.state,
        row.version,
        row.submittedAt?.toISOString(),
        row.receiptId ? (row.isLate ? "LATE" : "ON_TIME") : "",
        row.files.length,
        row.totalBytes,
        row.files.join(" | "),
        row.checksums.join(" | "),
      ]
        .map(csvCell)
        .join(","),
    );
    await db.insert(auditLogs).values({
      eventType: "SUBMISSION_METADATA_EXPORTED",
      actorId,
      targetType: "assignment",
      targetId: assignmentId,
      metadata: { rowCount: grouped.size },
    });
    return {
      fileName: `classsync-${
        assignment.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "assignment"
      }-submissions.csv`,
      csv: `\uFEFF${[header.map(csvCell).join(","), ...body].join("\r\n")}\r\n`,
    };
  } catch (error) {
    submissionError(error);
  }
}

export { requireSubmissionReviewer };
