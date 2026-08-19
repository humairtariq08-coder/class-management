import Link from "next/link";
import { FileSpreadsheet, ReceiptText } from "lucide-react";
import { SubmissionStatusBadge } from "@/components/shared/status-badges";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatBytes } from "@/features/storage/policy";
import type { TeacherSubmissionView } from "@/features/submissions/types";
import { GradeSubmissionForm } from "./grade-submission-form";

const academicDateTimeFormatter = new Intl.DateTimeFormat("en-PK", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Karachi",
});

export function TeacherSubmissionList({
  submissions,
  assignments,
}: {
  submissions: TeacherSubmissionView[];
  assignments: Array<{ id: string; label: string }>;
}) {
  if (assignments.length === 0) return null;
  return (
    <section className="page-stack" aria-labelledby="teacher-submissions-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Teacher review</span>
          <h2 id="teacher-submissions-title">Student submissions</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {assignments.map((assignment) => (
            <Button asChild variant="outline" size="sm" key={assignment.id}>
              <a
                href={`/api/submissions/export?assignmentId=${assignment.id}`}
                aria-label={`Export submissions for ${assignment.label}`}
              >
                <FileSpreadsheet aria-hidden="true" size={15} /> Export{" "}
                {assignment.label}
              </a>
            </Button>
          ))}
        </div>
      </div>
      {submissions.length === 0 ? (
        <Card className="empty-state">
          <h3>No submissions yet</h3>
          <p>Student submissions will appear here after server confirmation.</p>
        </Card>
      ) : (
        <div className="teacher-submission-list">
          {submissions.map((submission) => (
            <Card
              className="teacher-submission-row"
              key={submission.submissionId}
            >
              <div>
                <span className="eyebrow">
                  {submission.courseCode} · {submission.assignmentTitle}
                </span>
                <h3>{submission.studentName}</h3>
                <p>
                  {submission.registrationNumber ?? "No registration number"} ·
                  Version {submission.activeVersion ?? "—"}
                </p>
              </div>
              <div className="teacher-submission-meta">
                <SubmissionStatusBadge state={submission.state} />
                <span>
                  {submission.fileCount} file
                  {submission.fileCount === 1 ? "" : "s"} ·{" "}
                  {formatBytes(submission.totalBytes)}
                </span>
                {submission.submittedAt ? (
                  <time dateTime={submission.submittedAt}>
                    {academicDateTimeFormatter.format(
                      new Date(submission.submittedAt),
                    )}
                  </time>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {submission.receiptId && submission.activeVersion ? (
                  <Button asChild variant="outline" size="sm">
                    <Link
                      href={`/submissions/${submission.submissionId}/receipt?version=${submission.activeVersion}`}
                    >
                      <ReceiptText aria-hidden="true" size={15} /> Receipt
                    </Link>
                  </Button>
                ) : null}
              </div>
              {submission.canGrade && submission.activeVersion ? (
                <GradeSubmissionForm
                  feedback={submission.feedback}
                  grade={submission.grade}
                  submissionId={submission.submissionId}
                  totalMarks={submission.totalMarks}
                />
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
