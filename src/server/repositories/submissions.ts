import "server-only";

import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { CourseColor, SubmissionState } from "@/features/academic/types";
import type { AssignmentSubmissionPageData } from "@/features/submissions/types";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import {
  assignments,
  courseEnrollments,
  courses,
  courseTeachers,
  documents,
  profiles,
  submissions,
  submissionVersionDocuments,
  submissionVersions,
} from "@/lib/database/schema";
import { getActorAccess } from "./academic";

const colors = new Set<CourseColor>([
  "indigo",
  "cyan",
  "emerald",
  "amber",
  "rose",
  "violet",
]);

const submissionStates = new Set<SubmissionState>([
  "NOT_SUBMITTED",
  "UPLOADING",
  "SUBMITTED",
  "RESUBMITTED",
  "LATE",
  "GRADED",
  "RETURNED",
  "FAILED",
]);

function color(value: string): CourseColor {
  return colors.has(value as CourseColor) ? (value as CourseColor) : "indigo";
}

function state(value: string | null): SubmissionState {
  return submissionStates.has(value as SubmissionState)
    ? (value as SubmissionState)
    : "NOT_SUBMITTED";
}

export async function getAssignmentSubmissionPageData(
  db: ClassSyncDatabase,
  actorId: string,
): Promise<AssignmentSubmissionPageData> {
  const access = await getActorAccess(db, actorId);
  if (!access.active) {
    return { assignments: [], teacherSubmissions: [], reviewAssignments: [] };
  }
  const [enrolledCourses, teachingCourses] = await Promise.all([
    access.roles.has("STUDENT") || access.roles.has("CR")
      ? db
          .select({ id: courseEnrollments.courseId })
          .from(courseEnrollments)
          .where(
            and(
              eq(courseEnrollments.studentId, actorId),
              eq(courseEnrollments.state, "ACTIVE"),
            ),
          )
      : [],
    access.roles.has("TEACHER")
      ? db
          .select({ id: courseTeachers.courseId })
          .from(courseTeachers)
          .where(eq(courseTeachers.teacherId, actorId))
      : [],
  ]);
  const enrolledIds = enrolledCourses.map(({ id }) => id);
  const reviewCourseIds = teachingCourses.map(({ id }) => id);
  const readableCourseIds = Array.from(
    new Set([...enrolledIds, ...reviewCourseIds]),
  );
  const admin = access.roles.has("ADMIN");
  if (!admin && readableCourseIds.length === 0) {
    return { assignments: [], teacherSubmissions: [], reviewAssignments: [] };
  }

  const assignmentRows = await db
    .select({
      id: assignments.id,
      slug: assignments.slug,
      courseId: assignments.courseId,
      courseCode: courses.code,
      courseTitle: courses.title,
      courseColor: courses.color,
      title: assignments.title,
      description: assignments.description,
      deadline: assignments.deadline,
      totalMarks: assignments.totalMarks,
      assignmentState: assignments.state,
      lateAllowed: assignments.lateAllowed,
      lateDeadline: assignments.lateDeadline,
      allowedFormats: assignments.allowedFormats,
      maxFileSizeBytes: assignments.maxFileSizeBytes,
      multipleFilesAllowed: assignments.multipleFilesAllowed,
      resubmissionAllowed: assignments.resubmissionAllowed,
      maxVersions: assignments.maxVersions,
      submissionId: submissions.id,
      submissionState: submissions.state,
      activeVersion: submissions.activeVersion,
      submittedAt: submissions.submittedAt,
      latestReceiptId: submissionVersions.id,
      grade: submissions.grade,
      feedback: submissions.feedback,
      gradedAt: submissions.gradedAt,
    })
    .from(assignments)
    .innerJoin(courses, eq(courses.id, assignments.courseId))
    .leftJoin(
      submissions,
      and(
        eq(submissions.assignmentId, assignments.id),
        eq(submissions.studentId, actorId),
      ),
    )
    .leftJoin(
      submissionVersions,
      and(
        eq(submissionVersions.submissionId, submissions.id),
        eq(submissionVersions.version, submissions.activeVersion),
      ),
    )
    .where(
      and(
        admin ? undefined : inArray(assignments.courseId, readableCourseIds),
        isNull(assignments.archivedAt),
        inArray(assignments.state, ["PUBLISHED", "CLOSED"]),
      ),
    )
    .orderBy(desc(assignments.deadline));

  const reviewAssignments = assignmentRows
    .filter(
      (assignment) => admin || reviewCourseIds.includes(assignment.courseId),
    )
    .map((assignment) => ({
      id: assignment.id,
      label: `${assignment.courseCode} — ${assignment.title}`,
    }));
  const reviewableAssignmentIds = reviewAssignments.map(({ id }) => id);

  const reviewRows = reviewableAssignmentIds.length
    ? await db
        .select({
          assignmentId: assignments.id,
          assignmentTitle: assignments.title,
          courseCode: courses.code,
          submissionId: submissions.id,
          studentName: profiles.fullName,
          registrationNumber: profiles.registrationNumber,
          submissionState: submissions.state,
          submittedAt: submissions.submittedAt,
          activeVersion: submissions.activeVersion,
          receiptId: submissionVersions.id,
          isLate: submissionVersions.isLate,
          fileCount: sql<number>`count(${submissionVersionDocuments.documentId})::int`,
          totalBytes: sql<number>`coalesce(sum(${documents.sizeBytes}), 0)::bigint`,
          totalMarks: assignments.totalMarks,
          grade: submissions.grade,
          feedback: submissions.feedback,
          canGrade: courseTeachers.canGrade,
        })
        .from(submissions)
        .innerJoin(assignments, eq(assignments.id, submissions.assignmentId))
        .innerJoin(courses, eq(courses.id, assignments.courseId))
        .innerJoin(profiles, eq(profiles.id, submissions.studentId))
        .leftJoin(
          courseTeachers,
          and(
            eq(courseTeachers.courseId, assignments.courseId),
            eq(courseTeachers.teacherId, actorId),
          ),
        )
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
        .where(inArray(assignments.id, reviewableAssignmentIds))
        .groupBy(
          assignments.id,
          assignments.title,
          courses.code,
          submissions.id,
          profiles.fullName,
          profiles.registrationNumber,
          submissions.state,
          submissions.submittedAt,
          submissions.activeVersion,
          submissionVersions.id,
          submissionVersions.isLate,
          assignments.totalMarks,
          submissions.grade,
          submissions.feedback,
          courseTeachers.canGrade,
        )
        .orderBy(desc(submissions.submittedAt))
    : [];

  return {
    assignments: assignmentRows.map((assignment) => ({
      id: assignment.id,
      slug: assignment.slug,
      courseId: assignment.courseId,
      courseCode: assignment.courseCode,
      courseTitle: assignment.courseTitle,
      courseColor: color(assignment.courseColor),
      title: assignment.title,
      description: assignment.description,
      deadline: assignment.deadline.toISOString(),
      totalMarks: assignment.totalMarks,
      status:
        assignment.assignmentState === "CLOSED"
          ? ("CLOSED" as const)
          : ("PUBLISHED" as const),
      lateAllowed: assignment.lateAllowed,
      lateDeadline: assignment.lateDeadline?.toISOString() ?? null,
      allowedFormats: assignment.allowedFormats,
      maxFileSizeBytes: assignment.maxFileSizeBytes,
      multipleFilesAllowed: assignment.multipleFilesAllowed,
      resubmissionAllowed: assignment.resubmissionAllowed,
      maxVersions: assignment.maxVersions,
      canSubmit: enrolledIds.includes(assignment.courseId),
      submission:
        assignment.submissionId &&
        assignment.activeVersion &&
        assignment.submittedAt
          ? {
              id: assignment.submissionId,
              state: state(assignment.submissionState),
              activeVersion: assignment.activeVersion,
              submittedAt: assignment.submittedAt.toISOString(),
              latestReceiptId: assignment.latestReceiptId,
              grade:
                assignment.submissionState === "GRADED"
                  ? assignment.grade
                  : null,
              feedback:
                assignment.submissionState === "GRADED" ||
                assignment.submissionState === "RETURNED"
                  ? assignment.feedback
                  : null,
              gradedAt:
                assignment.submissionState === "GRADED" ||
                assignment.submissionState === "RETURNED"
                  ? (assignment.gradedAt?.toISOString() ?? null)
                  : null,
            }
          : null,
    })),
    teacherSubmissions: reviewRows.map((submission) => ({
      assignmentId: submission.assignmentId,
      assignmentTitle: submission.assignmentTitle,
      courseCode: submission.courseCode,
      submissionId: submission.submissionId,
      studentName: submission.studentName,
      registrationNumber: submission.registrationNumber,
      state: state(submission.submissionState),
      submittedAt: submission.submittedAt?.toISOString() ?? null,
      activeVersion: submission.activeVersion,
      receiptId: submission.receiptId,
      isLate: submission.isLate ?? false,
      fileCount: Number(submission.fileCount),
      totalBytes: Number(submission.totalBytes),
      totalMarks: submission.totalMarks,
      grade: submission.grade,
      feedback: submission.feedback,
      canGrade: submission.canGrade ?? false,
    })),
    reviewAssignments,
  };
}
