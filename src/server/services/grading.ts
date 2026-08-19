import "server-only";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { GradingInput } from "@/features/grading/validation";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import {
  assignments,
  courseTeachers,
  notifications,
  submissions,
} from "@/lib/database/schema";
import { getActorAccess, writeAuditLog } from "@/server/repositories/academic";

export class GradingAuthorizationError extends Error {
  constructor(
    message = "Only an assigned teacher with grading permission can grade this submission.",
  ) {
    super(message);
    this.name = "GradingAuthorizationError";
  }
}

async function requireAuthorizedGrader(
  db: ClassSyncDatabase,
  actorId: string,
  courseId: string,
) {
  const access = await getActorAccess(db, actorId);
  if (!access.active || !access.roles.has("TEACHER")) {
    throw new GradingAuthorizationError();
  }
  const [permission] = await db
    .select({ canGrade: courseTeachers.canGrade })
    .from(courseTeachers)
    .where(
      and(
        eq(courseTeachers.courseId, courseId),
        eq(courseTeachers.teacherId, actorId),
        eq(courseTeachers.canGrade, true),
      ),
    )
    .limit(1);
  if (!permission) throw new GradingAuthorizationError();
}

export async function gradeSubmission(
  db: ClassSyncDatabase,
  actorId: string,
  input: GradingInput,
) {
  return db.transaction(async (tx) => {
    const transactionDb = tx as unknown as ClassSyncDatabase;
    const [record] = await tx
      .select({
        submissionId: submissions.id,
        studentId: submissions.studentId,
        state: submissions.state,
        activeVersion: submissions.activeVersion,
        submittedAt: submissions.submittedAt,
        previousGrade: submissions.grade,
        previousFeedback: submissions.feedback,
        courseId: assignments.courseId,
        assignmentSlug: assignments.slug,
        assignmentTitle: assignments.title,
        totalMarks: assignments.totalMarks,
      })
      .from(submissions)
      .innerJoin(assignments, eq(assignments.id, submissions.assignmentId))
      .where(eq(submissions.id, input.submissionId))
      .limit(1)
      .for("update");
    if (!record) throw new Error("Submission was not found.");
    await requireAuthorizedGrader(transactionDb, actorId, record.courseId);
    if (
      !record.activeVersion ||
      !record.submittedAt ||
      record.state === "NOT_SUBMITTED"
    ) {
      throw new Error("This submission has no completed version to grade.");
    }
    if (input.grade !== null && input.grade > record.totalMarks) {
      throw new Error(`Marks cannot exceed ${record.totalMarks}.`);
    }

    const gradedAt = new Date();
    const nextState = input.intent === "PUBLISH" ? "GRADED" : "RETURNED";
    const nextGrade = input.intent === "PUBLISH" ? input.grade : null;
    const nextFeedback = input.feedback || null;
    if (
      record.state === nextState &&
      record.previousGrade === nextGrade &&
      record.previousFeedback === nextFeedback
    ) {
      return {
        state: nextState,
        grade: nextGrade,
        feedback: nextFeedback,
        gradedAt: null,
        changed: false,
      };
    }
    const gradeEventId = randomUUID();
    const [updated] = await tx
      .update(submissions)
      .set({
        state: nextState,
        grade: nextGrade,
        feedback: nextFeedback,
        gradedBy: actorId,
        gradedAt,
        updatedAt: gradedAt,
      })
      .where(eq(submissions.id, record.submissionId))
      .returning({ id: submissions.id });
    if (!updated) throw new Error("Submission was not found.");

    await writeAuditLog(transactionDb, {
      eventType: "GRADE_CHANGED",
      actorId,
      targetType: "submission",
      targetId: record.submissionId,
      metadata: {
        previousState: record.state,
        nextState,
        previousGrade: record.previousGrade,
        nextGrade,
        activeVersion: record.activeVersion,
        feedbackChanged: record.previousFeedback !== nextFeedback,
      },
    });

    const published = input.intent === "PUBLISH";
    await tx
      .insert(notifications)
      .values({
        recipientId: record.studentId,
        type: published ? "GRADE_PUBLISHED" : "SUBMISSION_RETURNED",
        title: published ? "Grade published" : "Submission returned",
        body: published
          ? `${record.assignmentTitle}: ${nextGrade}/${record.totalMarks}`
          : `${record.assignmentTitle} was returned with teacher feedback.`,
        href: `/assignments#${record.assignmentSlug}`,
        dedupeKey: `grading-event:${gradeEventId}`,
        deliveryState: "SENT",
        createdAt: gradedAt,
      })
      .onConflictDoNothing();
    return {
      state: nextState,
      grade: nextGrade,
      feedback: nextFeedback,
      gradedAt: gradedAt.toISOString(),
      changed: true,
    };
  });
}
