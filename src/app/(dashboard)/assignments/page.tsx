import Link from "next/link";
import {
  CalendarClock,
  FileCheck2,
  FileText,
  Info,
  ReceiptText,
  RotateCcw,
  Star,
} from "lucide-react";
import { CourseMark } from "@/components/shared/course-mark";
import { PageHeader } from "@/components/shared/page-header";
import { SubmissionStatusBadge } from "@/components/shared/status-badges";
import { SubmissionUploader } from "@/components/submissions/submission-uploader";
import { TeacherSubmissionList } from "@/components/submissions/teacher-submission-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getAssignments } from "@/features/academic/seed-data";
import {
  courseById,
  formatAcademicDate,
  relativeTime,
} from "@/features/academic/presentation";
import type { AssignmentSubmissionView } from "@/features/submissions/types";
import { formatBytes, STORAGE_LIMITS } from "@/features/storage/policy";
import { requireActiveProfile } from "@/lib/auth/session";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { isR2Configured } from "@/lib/r2/environment";
import { getAssignmentSubmissionPageData } from "@/server/repositories/submissions";

export const metadata = { title: "Assignments" };
export const dynamic = "force-dynamic";

function previewAssignments(referenceDate: Date): AssignmentSubmissionView[] {
  return getAssignments(referenceDate).map((assignment) => {
    const course = courseById(assignment.courseId);
    return {
      id: assignment.id,
      slug: assignment.id,
      courseId: assignment.courseId,
      courseCode: course.code,
      courseTitle: course.title,
      courseColor: course.color,
      title: assignment.title,
      description: assignment.description,
      deadline: assignment.deadline,
      totalMarks: assignment.totalMarks,
      status: assignment.status,
      lateAllowed: assignment.lateAllowed,
      lateDeadline: assignment.lateDeadline ?? null,
      allowedFormats: assignment.allowedFormats,
      maxFileSizeBytes: 10 * 1024 * 1024,
      multipleFilesAllowed: false,
      resubmissionAllowed: false,
      maxVersions: 1,
      canSubmit: false,
      submission: null,
    };
  });
}

function submissionWindowOpen(assignment: AssignmentSubmissionView, now: Date) {
  if (assignment.status !== "PUBLISHED") return false;
  if (now <= new Date(assignment.deadline)) return true;
  return Boolean(
    assignment.lateAllowed &&
    assignment.lateDeadline &&
    now <= new Date(assignment.lateDeadline),
  );
}

export default async function AssignmentsPage() {
  const referenceDate = new Date();
  const profile = await requireActiveProfile();
  const databaseConfigured = isDatabaseConfigured();
  const persistent = databaseConfigured
    ? await getAssignmentSubmissionPageData(getDatabase(), profile.id)
    : null;
  const data = persistent ?? {
    assignments: previewAssignments(referenceDate),
    teacherSubmissions: [],
    reviewAssignments: [],
  };
  const storageConfigured = databaseConfigured && isR2Configured();
  const openCount = data.assignments.filter((assignment) =>
    submissionWindowOpen(assignment, referenceDate),
  ).length;
  const studentCanSubmit = data.assignments.some(
    (assignment) => assignment.canSubmit,
  );

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Coursework"
        title="Assignments"
        description="Submit private coursework, track replacement versions, and keep server-confirmed receipts."
        action={
          <Badge variant="warning">
            <CalendarClock aria-hidden="true" size={13} /> {openCount} open
          </Badge>
        }
      />
      {studentCanSubmit && !storageConfigured ? (
        <Card className="read-only-banner">
          <Info aria-hidden="true" size={19} />
          <div>
            <strong>Submission storage is not configured</strong>
            <p>
              Assignment details remain available, but uploads require the
              private database and R2 settings.
            </p>
          </div>
        </Card>
      ) : null}
      <section className="assignment-list" aria-label="Assignments">
        {data.assignments.map((assignment) => {
          const windowOpen = submissionWindowOpen(assignment, referenceDate);
          const activeVersion = assignment.submission?.activeVersion ?? 0;
          const versionAvailable =
            !assignment.submission ||
            (assignment.resubmissionAllowed &&
              activeVersion < assignment.maxVersions);
          const canUpload =
            assignment.canSubmit &&
            storageConfigured &&
            windowOpen &&
            versionAvailable;
          return (
            <Card
              className="assignment-card"
              id={assignment.slug}
              key={assignment.id}
            >
              <div className="assignment-course">
                <CourseMark
                  code={assignment.courseCode}
                  color={assignment.courseColor}
                />
                <div>
                  <span>{assignment.courseCode}</span>
                  <strong>{assignment.courseTitle}</strong>
                </div>
              </div>
              <div className="assignment-main">
                <div className="assignment-title">
                  <FileText aria-hidden="true" size={19} />
                  <div>
                    <h2>{assignment.title}</h2>
                    <p>{assignment.description}</p>
                  </div>
                </div>
                <div className="assignment-rules">
                  <span>
                    <CalendarClock aria-hidden="true" size={15} /> Due{" "}
                    {formatAcademicDate(assignment.deadline)} (
                    {relativeTime(assignment.deadline, referenceDate)})
                  </span>
                  <span>
                    <FileCheck2 aria-hidden="true" size={15} />{" "}
                    {assignment.totalMarks} marks ·{" "}
                    {assignment.allowedFormats.join(", ") || "standard formats"}{" "}
                    · max{" "}
                    {formatBytes(
                      Math.min(
                        assignment.maxFileSizeBytes,
                        STORAGE_LIMITS.submission,
                      ),
                    )}{" "}
                    per file
                  </span>
                  <span>
                    <RotateCcw aria-hidden="true" size={15} />{" "}
                    {assignment.resubmissionAllowed
                      ? `${assignment.maxVersions} versions allowed`
                      : "Replacement disabled"}{" "}
                    ·{" "}
                    {assignment.lateAllowed && assignment.lateDeadline
                      ? `late until ${formatAcademicDate(assignment.lateDeadline)}`
                      : "late submissions disabled"}
                  </span>
                </div>
                {assignment.submission?.state === "GRADED" ? (
                  <div className="grade-result published">
                    <Star aria-hidden="true" size={18} />
                    <div>
                      <strong>
                        Grade: {assignment.submission.grade}/
                        {assignment.totalMarks}
                      </strong>
                      {assignment.submission.feedback ? (
                        <p>{assignment.submission.feedback}</p>
                      ) : null}
                    </div>
                  </div>
                ) : assignment.submission?.state === "RETURNED" ? (
                  <div className="grade-result returned">
                    <RotateCcw aria-hidden="true" size={18} />
                    <div>
                      <strong>Returned for revision</strong>
                      <p>{assignment.submission.feedback}</p>
                    </div>
                  </div>
                ) : null}
                {canUpload ? (
                  <SubmissionUploader
                    assignment={{
                      id: assignment.id,
                      allowedFormats: assignment.allowedFormats,
                      maxFileSizeBytes: assignment.maxFileSizeBytes,
                      multipleFilesAllowed: assignment.multipleFilesAllowed,
                    }}
                  />
                ) : assignment.canSubmit && !windowOpen ? (
                  <p className="form-feedback warning">
                    <CalendarClock aria-hidden="true" size={16} /> The
                    server-enforced submission window is closed.
                  </p>
                ) : assignment.canSubmit && !versionAvailable ? (
                  <p className="form-feedback warning">
                    <RotateCcw aria-hidden="true" size={16} /> No additional
                    submission versions are allowed.
                  </p>
                ) : null}
              </div>
              <div className="assignment-actions">
                <SubmissionStatusBadge
                  state={assignment.submission?.state ?? "NOT_SUBMITTED"}
                />
                {assignment.submission ? (
                  <span className="muted-copy">
                    Version {assignment.submission.activeVersion}
                  </span>
                ) : null}
                {assignment.submission?.latestReceiptId ? (
                  <Button asChild variant="outline">
                    <Link
                      href={`/submissions/${assignment.submission.id}/receipt?version=${assignment.submission.activeVersion}`}
                    >
                      <ReceiptText aria-hidden="true" size={16} /> Receipt
                    </Link>
                  </Button>
                ) : null}
              </div>
            </Card>
          );
        })}
      </section>
      <TeacherSubmissionList
        submissions={data.teacherSubmissions}
        assignments={data.reviewAssignments}
      />
    </div>
  );
}
