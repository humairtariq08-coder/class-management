import { Badge } from "@/components/ui/badge";
import type {
  ScheduleExceptionType,
  SubmissionState,
} from "@/features/academic/types";

const exceptionLabels: Record<ScheduleExceptionType, string> = {
  CANCELLED: "Cancelled",
  RESCHEDULED: "Rescheduled",
  ROOM_CHANGED: "Room changed",
  EXTRA_CLASS: "Extra class",
  ONLINE_CLASS: "Online",
  TEACHER_CHANGED: "Teacher changed",
};

export function ScheduleChangeBadge({ type }: { type: ScheduleExceptionType }) {
  return (
    <Badge
      variant={
        type === "CANCELLED"
          ? "danger"
          : type === "EXTRA_CLASS"
            ? "success"
            : "warning"
      }
    >
      {exceptionLabels[type]}
    </Badge>
  );
}

const submissionLabels: Record<SubmissionState, string> = {
  NOT_SUBMITTED: "Not submitted",
  UPLOADING: "Uploading",
  SUBMITTED: "Submitted",
  RESUBMITTED: "Resubmitted",
  LATE: "Late",
  GRADED: "Graded",
  RETURNED: "Returned",
  FAILED: "Failed",
};

export function SubmissionStatusBadge({ state }: { state: SubmissionState }) {
  const variant =
    state === "GRADED" || state === "SUBMITTED" || state === "RESUBMITTED"
      ? "success"
      : state === "LATE" || state === "FAILED"
        ? "danger"
        : "warning";
  return <Badge variant={variant}>{submissionLabels[state]}</Badge>;
}
