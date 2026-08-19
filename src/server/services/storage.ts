import "server-only";

import { randomUUID } from "node:crypto";
import { and, count, eq, inArray, like, sql } from "drizzle-orm";
import {
  objectKeyBelongsToResource,
  resourceObjectKey,
} from "@/features/storage/object-keys";
import {
  type AllowedExtension,
  type ResourceUploadCompletion,
  type ResourceUploadRequest,
  STORAGE_LIMITS,
  StoragePolicyError,
  extensionFromName as declaredExtension,
  normalizeOriginalName,
  quotaState,
  signatureMatches,
  validateResourceFileDeclaration,
} from "@/features/storage/policy";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import {
  auditLogs,
  assignments,
  courseEnrollments,
  courses,
  documents,
  resources,
  sectionMembers,
  submissions,
  submissionVersionDocuments,
  submissionVersions,
} from "@/lib/database/schema";
import { getR2Environment } from "@/lib/r2/environment";
import {
  createPresignedDownload,
  createPresignedUpload,
  inspectObject,
  readObjectPrefix,
} from "@/lib/r2/operations";
import {
  getActorAccess,
  isCourseTeacher,
  isSectionRepresentative,
} from "@/server/repositories/academic";
import { notifyCourseMembers } from "@/server/services/notifications";

const pendingUploadRateLimit = 10;

export class StorageServiceError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "StorageServiceError";
    this.code = code;
    this.status = status;
  }
}

function toStorageError(error: unknown): never {
  if (error instanceof StorageServiceError) throw error;
  if (error instanceof StoragePolicyError) {
    throw new StorageServiceError(error.code, error.message);
  }
  throw new StorageServiceError(
    "STORAGE_UNAVAILABLE",
    "Private storage is temporarily unavailable.",
    503,
  );
}

async function courseRecord(db: ClassSyncDatabase, courseId: string) {
  const [course] = await db
    .select({
      id: courses.id,
      semesterId: courses.semesterId,
      sectionId: courses.sectionId,
    })
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);
  if (!course) {
    throw new StorageServiceError("COURSE_NOT_FOUND", "Course not found.", 404);
  }
  return course;
}

async function requireActiveActor(db: ClassSyncDatabase, actorId: string) {
  const access = await getActorAccess(db, actorId);
  if (!access.active) {
    throw new StorageServiceError(
      "ACTIVE_PROFILE_REQUIRED",
      "An active database profile is required.",
      403,
    );
  }
  return access;
}

async function requireResourceManager(
  db: ClassSyncDatabase,
  actorId: string,
  courseId: string,
) {
  const [access, course] = await Promise.all([
    requireActiveActor(db, actorId),
    courseRecord(db, courseId),
  ]);
  if (access.roles.has("ADMIN")) return course;
  const allowed =
    (access.roles.has("TEACHER") &&
      (await isCourseTeacher(db, actorId, courseId))) ||
    (access.roles.has("CR") &&
      (await isSectionRepresentative(db, actorId, course.sectionId)));
  if (!allowed) {
    throw new StorageServiceError(
      "RESOURCE_UPLOAD_FORBIDDEN",
      "You cannot upload resources for this course.",
      403,
    );
  }
  return course;
}

async function requireResourceReader(
  db: ClassSyncDatabase,
  actorId: string,
  courseId: string,
  sectionId: string,
) {
  const access = await requireActiveActor(db, actorId);
  if (access.roles.has("ADMIN")) return;
  const [teacher, enrollment, membership] = await Promise.all([
    isCourseTeacher(db, actorId, courseId),
    db
      .select({ id: courseEnrollments.courseId })
      .from(courseEnrollments)
      .where(
        and(
          eq(courseEnrollments.courseId, courseId),
          eq(courseEnrollments.studentId, actorId),
          eq(courseEnrollments.state, "ACTIVE"),
        ),
      )
      .limit(1),
    db
      .select({ id: sectionMembers.sectionId })
      .from(sectionMembers)
      .where(
        and(
          eq(sectionMembers.sectionId, sectionId),
          eq(sectionMembers.profileId, actorId),
          eq(sectionMembers.state, "ACTIVE"),
        ),
      )
      .limit(1),
  ]);
  if (!teacher && enrollment.length === 0 && membership.length === 0) {
    throw new StorageServiceError(
      "DOCUMENT_DOWNLOAD_FORBIDDEN",
      "You cannot download this private document.",
      403,
    );
  }
}

async function resourceUsage(db: ClassSyncDatabase, courseId: string) {
  const prefix = `resources/%/${courseId.toLowerCase()}/%`;
  const [row] = await db
    .select({
      bytes: sql<number>`coalesce(sum(${documents.sizeBytes}), 0)::bigint`,
    })
    .from(documents)
    .where(
      and(
        like(documents.objectKey, prefix),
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

async function enforceRateLimit(db: ClassSyncDatabase, actorId: string) {
  const since = new Date(Date.now() - 60_000);
  const [row] = await db
    .select({ value: count() })
    .from(documents)
    .where(
      and(
        eq(documents.ownerId, actorId),
        eq(documents.scanResult, "PENDING_UPLOAD"),
        sql`${documents.createdAt} >= ${since}`,
      ),
    );
  if (Number(row?.value ?? 0) >= pendingUploadRateLimit) {
    throw new StorageServiceError(
      "UPLOAD_RATE_LIMITED",
      "Too many uploads were requested. Wait one minute and try again.",
      429,
    );
  }
}

export async function beginResourceUpload(
  db: ClassSyncDatabase,
  actorId: string,
  input: ResourceUploadRequest,
) {
  try {
    const extension = validateResourceFileDeclaration(input.file);
    const course = await requireResourceManager(db, actorId, input.courseId);
    const environment = getR2Environment();
    const resourceId = randomUUID();
    const documentId = randomUUID();
    const objectKey = resourceObjectKey({
      semesterId: course.semesterId,
      courseId: input.courseId,
      resourceId,
      documentId,
      extension,
    });
    const originalName = normalizeOriginalName(input.file.name);
    let usedBytes = 0;
    await db.transaction(async (tx) => {
      await tx
        .select({ id: courses.id })
        .from(courses)
        .where(eq(courses.id, input.courseId))
        .for("update");
      const transactionDb = tx as unknown as ClassSyncDatabase;
      await enforceRateLimit(transactionDb, actorId);
      usedBytes = await resourceUsage(transactionDb, input.courseId);
      if (usedBytes + input.file.sizeBytes > STORAGE_LIMITS.courseResources) {
        throw new StorageServiceError(
          "COURSE_QUOTA_EXCEEDED",
          "This course has reached its 5 GB resource quota.",
          409,
        );
      }
      await tx.insert(documents).values({
        id: documentId,
        ownerId: actorId,
        provider: "R2",
        bucket: environment.R2_BUCKET_NAME,
        objectKey,
        originalName,
        contentType: input.file.contentType,
        sizeBytes: input.file.sizeBytes,
        checksumSha256: input.file.checksumSha256?.toLowerCase(),
        lifecycle: "QUARANTINED",
        scanResult: "PENDING_UPLOAD",
      });
    });

    try {
      const signed = await createPresignedUpload({
        objectKey,
        contentType: input.file.contentType,
        sizeBytes: input.file.sizeBytes,
        ...(input.file.checksumSha256
          ? { checksumSha256: input.file.checksumSha256 }
          : {}),
      });
      return {
        documentId,
        resourceId,
        courseId: input.courseId,
        uploadUrl: signed.url,
        expiresIn: signed.expiresIn,
        requiredHeaders: {
          "content-type": input.file.contentType,
          ...(signed.checksumBase64
            ? { "x-amz-checksum-sha256": signed.checksumBase64 }
            : {}),
        },
        quota: {
          usedBytes,
          reservedBytes: input.file.sizeBytes,
          limitBytes: STORAGE_LIMITS.courseResources,
          state: quotaState(
            usedBytes + input.file.sizeBytes,
            STORAGE_LIMITS.courseResources,
          ),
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
        .where(eq(documents.id, documentId));
      throw new StorageServiceError(
        "UPLOAD_SIGNING_FAILED",
        "A private upload could not be prepared. Please retry.",
        503,
      );
    }
  } catch (error) {
    toStorageError(error);
  }
}

function expectedChecksumBase64(checksumHex: string | null) {
  return checksumHex
    ? Buffer.from(checksumHex, "hex").toString("base64")
    : null;
}

function isUniqueViolation(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

export async function completeResourceUpload(
  db: ClassSyncDatabase,
  actorId: string,
  input: ResourceUploadCompletion,
) {
  try {
    await requireResourceManager(db, actorId, input.courseId);
    const [document] = await db
      .select()
      .from(documents)
      .where(
        and(eq(documents.id, input.documentId), eq(documents.ownerId, actorId)),
      )
      .limit(1);
    if (!document) {
      throw new StorageServiceError(
        "UPLOAD_NOT_FOUND",
        "The pending upload was not found.",
        404,
      );
    }
    const [existing] = await db
      .select({ id: resources.id })
      .from(resources)
      .where(eq(resources.documentId, input.documentId))
      .limit(1);
    if (existing) return { resourceId: existing.id, alreadyCompleted: true };
    if (
      !objectKeyBelongsToResource(document.objectKey, input) ||
      document.lifecycle !== "QUARANTINED" ||
      document.scanResult !== "PENDING_UPLOAD"
    ) {
      throw new StorageServiceError(
        "UPLOAD_SCOPE_MISMATCH",
        "The upload does not belong to this resource request.",
        409,
      );
    }

    const extension = declaredExtension(
      document.originalName,
    ) as AllowedExtension;
    const [head, prefix] = await Promise.all([
      inspectObject(document.objectKey),
      readObjectPrefix(document.objectKey),
    ]);
    const expectedChecksum = expectedChecksumBase64(document.checksumSha256);
    const valid =
      head.ContentLength === document.sizeBytes &&
      head.ContentType === document.contentType &&
      (!expectedChecksum || head.ChecksumSHA256 === expectedChecksum) &&
      signatureMatches(extension, prefix);
    if (!valid) {
      await db
        .update(documents)
        .set({
          lifecycle: "QUARANTINED",
          scanResult: "VALIDATION_REJECTED",
          updatedAt: new Date(),
        })
        .where(eq(documents.id, document.id));
      throw new StorageServiceError(
        "UPLOADED_OBJECT_REJECTED",
        "The uploaded object did not pass server verification.",
        422,
      );
    }

    try {
      await db.transaction(async (tx) => {
        await tx
          .update(documents)
          .set({
            lifecycle: "ACTIVE",
            scanResult: "SIGNATURE_VERIFIED",
            updatedAt: new Date(),
          })
          .where(eq(documents.id, document.id));
        await tx.insert(resources).values({
          id: input.resourceId,
          courseId: input.courseId,
          documentId: document.id,
          title: input.title,
          description: input.description,
          category: input.category,
          uploadedBy: actorId,
        });
        await tx.insert(auditLogs).values({
          eventType: "DOCUMENT_UPLOADED",
          actorId,
          targetType: "document",
          targetId: document.id,
          metadata: {
            resourceId: input.resourceId,
            courseId: input.courseId,
            sizeBytes: document.sizeBytes,
          },
        });
        await notifyCourseMembers(
          tx as unknown as ClassSyncDatabase,
          input.courseId,
          {
            type: "RESOURCE_UPLOADED",
            title: "New course resource",
            body: `${input.title} is now available.`,
            href: "/resources",
            dedupeKey: `resource:${input.resourceId}`,
          },
          actorId,
        );
      });
    } catch (error) {
      // The completion endpoint is safe to retry. If two callbacks race, the
      // partial unique index permits exactly one resource to claim the file.
      if (isUniqueViolation(error)) {
        const [completed] = await db
          .select({ id: resources.id })
          .from(resources)
          .where(eq(resources.documentId, input.documentId))
          .limit(1);
        if (completed) {
          return { resourceId: completed.id, alreadyCompleted: true };
        }
      }
      throw error;
    }
    return { resourceId: input.resourceId, alreadyCompleted: false };
  } catch (error) {
    toStorageError(error);
  }
}

export async function abandonResourceUpload(
  db: ClassSyncDatabase,
  actorId: string,
  input: { documentId: string; resourceId: string; courseId: string },
) {
  try {
    await requireResourceManager(db, actorId, input.courseId);
    const [document] = await db
      .select({
        id: documents.id,
        objectKey: documents.objectKey,
        lifecycle: documents.lifecycle,
        scanResult: documents.scanResult,
      })
      .from(documents)
      .where(
        and(eq(documents.id, input.documentId), eq(documents.ownerId, actorId)),
      )
      .limit(1);
    if (
      !document ||
      !objectKeyBelongsToResource(document.objectKey, input) ||
      document.lifecycle !== "QUARANTINED" ||
      document.scanResult !== "PENDING_UPLOAD"
    ) {
      throw new StorageServiceError(
        "UPLOAD_NOT_FOUND",
        "The pending upload was not found.",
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
      .where(eq(documents.id, document.id));
    await db.insert(auditLogs).values({
      eventType: "DOCUMENT_UPLOAD_ABANDONED",
      actorId,
      targetType: "document",
      targetId: document.id,
      metadata: { courseId: input.courseId },
    });
  } catch (error) {
    toStorageError(error);
  }
}

export async function authorizeDocumentDownload(
  db: ClassSyncDatabase,
  actorId: string,
  documentId: string,
) {
  try {
    const [record] = await db
      .select({
        document: documents,
        courseId: resources.courseId,
        sectionId: courses.sectionId,
      })
      .from(documents)
      .innerJoin(resources, eq(resources.documentId, documents.id))
      .innerJoin(courses, eq(courses.id, resources.courseId))
      .where(
        and(
          eq(documents.id, documentId),
          inArray(documents.lifecycle, ["ACTIVE", "READ_ONLY", "ARCHIVED"]),
        ),
      )
      .limit(1);
    let downloadableDocument = record?.document;
    let courseId = record?.courseId;
    if (record) {
      await requireResourceReader(
        db,
        actorId,
        record.courseId,
        record.sectionId,
      );
    } else {
      const [submissionRecord] = await db
        .select({
          document: documents,
          courseId: assignments.courseId,
          studentId: submissions.studentId,
        })
        .from(documents)
        .innerJoin(
          submissionVersionDocuments,
          eq(submissionVersionDocuments.documentId, documents.id),
        )
        .innerJoin(
          submissionVersions,
          eq(
            submissionVersions.id,
            submissionVersionDocuments.submissionVersionId,
          ),
        )
        .innerJoin(
          submissions,
          eq(submissions.id, submissionVersions.submissionId),
        )
        .innerJoin(assignments, eq(assignments.id, submissions.assignmentId))
        .where(
          and(
            eq(documents.id, documentId),
            inArray(documents.lifecycle, ["ACTIVE", "READ_ONLY", "ARCHIVED"]),
          ),
        )
        .limit(1);
      if (submissionRecord) {
        if (submissionRecord.studentId !== actorId) {
          const access = await requireActiveActor(db, actorId);
          const teacher =
            access.roles.has("TEACHER") &&
            (await isCourseTeacher(db, actorId, submissionRecord.courseId));
          if (!access.roles.has("ADMIN") && !teacher) {
            throw new StorageServiceError(
              "DOCUMENT_DOWNLOAD_FORBIDDEN",
              "You cannot download this private submission.",
              403,
            );
          }
        } else {
          await requireActiveActor(db, actorId);
        }
        downloadableDocument = submissionRecord.document;
        courseId = submissionRecord.courseId;
      }
    }
    if (!downloadableDocument || !courseId) {
      throw new StorageServiceError(
        "DOCUMENT_NOT_FOUND",
        "Document not found.",
        404,
      );
    }
    const url = await createPresignedDownload({
      objectKey: downloadableDocument.objectKey,
      originalName: downloadableDocument.originalName,
      contentType: downloadableDocument.contentType,
    });
    await db.insert(auditLogs).values({
      eventType: "DOCUMENT_DOWNLOAD_AUTHORIZED",
      actorId,
      targetType: "document",
      targetId: downloadableDocument.id,
      metadata: { courseId },
    });
    return url;
  } catch (error) {
    toStorageError(error);
  }
}

export async function getCourseResourceUsage(
  db: ClassSyncDatabase,
  courseId: string,
) {
  const usedBytes = await resourceUsage(db, courseId);
  return {
    usedBytes,
    limitBytes: STORAGE_LIMITS.courseResources,
    state: quotaState(usedBytes, STORAGE_LIMITS.courseResources),
  };
}
