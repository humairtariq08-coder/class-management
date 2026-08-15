import {
  CalendarClock,
  FileCheck2,
  FileText,
  Info,
  RotateCcw,
} from "lucide-react";
import { CourseMark } from "@/components/shared/course-mark";
import { PageHeader } from "@/components/shared/page-header";
import { SubmissionStatusBadge } from "@/components/shared/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getAssignments } from "@/features/academic/seed-data";
import {
  courseById,
  formatAcademicDate,
  relativeTime,
} from "@/features/academic/presentation";
import { requireActiveProfile } from "@/lib/auth/session";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { getPersistentAssignments } from "@/server/repositories/dashboard";

export const metadata = { title: "Assignments" };
export const dynamic = "force-dynamic";

export default async function AssignmentsPage() {
  const referenceDate = new Date();
  const profile = await requireActiveProfile();
  const persistent = isDatabaseConfigured()
    ? await getPersistentAssignments(getDatabase(), profile.id)
    : null;
  const assignmentRows =
    persistent ??
    getAssignments(referenceDate).map((assignment) => {
      const course = courseById(assignment.courseId);
      return {
        ...assignment,
        courseCode: course.code,
        courseTitle: course.title,
        courseColor: course.color,
      };
    });
  const openCount = assignmentRows.filter(
    (item) => item.status === "PUBLISHED",
  ).length;
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Coursework"
        title="Assignments"
        description="Published tasks, deadlines, submission rules and your current status."
        action={
          <Badge variant="warning">
            <CalendarClock aria-hidden="true" size={13} /> {openCount} open
          </Badge>
        }
      />
      <Card className="read-only-banner">
        <Info aria-hidden="true" size={19} />
        <div>
          <strong>Read-only assignment preview</strong>
          <p>
            Secure uploads and receipts arrive in Phase 5. A task is never
            marked submitted without server confirmation.
          </p>
        </div>
      </Card>
      <section className="assignment-list" aria-label="Assignments">
        {assignmentRows.map((assignment) => {
          const closed = assignment.status === "CLOSED";
          return (
            <Card
              className="assignment-card"
              id={assignment.id}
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
                    {assignment.allowedFormats.join(", ")}
                  </span>
                  <span>
                    <RotateCcw aria-hidden="true" size={15} />{" "}
                    {assignment.lateAllowed
                      ? `Late until ${formatAcademicDate(assignment.lateDeadline!)}`
                      : "Late submissions disabled"}
                  </span>
                </div>
              </div>
              <div className="assignment-actions">
                <SubmissionStatusBadge state={assignment.submissionState} />
                <Button variant="outline" disabled>
                  {closed
                    ? "View result"
                    : assignment.submissionState === "NOT_SUBMITTED"
                      ? "Submit in Phase 5"
                      : "View submission"}
                </Button>
              </div>
            </Card>
          );
        })}
      </section>
    </div>
  );
}
