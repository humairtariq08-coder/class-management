"use client";

import { useActionState } from "react";
import { RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { initialGradingFormState } from "@/features/grading/validation";
import { gradeSubmissionAction } from "@/server/actions/grading";

export function GradeSubmissionForm({
  submissionId,
  totalMarks,
  grade,
  feedback,
}: {
  submissionId: string;
  totalMarks: number;
  grade: number | null;
  feedback: string | null;
}) {
  const [state, action, pending] = useActionState(
    gradeSubmissionAction,
    initialGradingFormState,
  );
  return (
    <form action={action} className="grading-form">
      <input name="submissionId" type="hidden" value={submissionId} />
      <label>
        Marks
        <span className="grade-input-wrap">
          <input
            aria-describedby={`grade-help-${submissionId}`}
            defaultValue={grade ?? ""}
            inputMode="numeric"
            max={totalMarks}
            min={0}
            name="grade"
            step={1}
            type="number"
          />
          <span>/ {totalMarks}</span>
        </span>
        <small id={`grade-help-${submissionId}`}>
          Required only when publishing a grade.
        </small>
      </label>
      <label>
        Feedback
        <textarea
          defaultValue={feedback ?? ""}
          maxLength={4_000}
          name="feedback"
          placeholder="Give specific, actionable feedback."
          rows={3}
        />
      </label>
      {state.message ? (
        <p className={`form-feedback ${state.status}`} role="status">
          {state.message}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} name="intent" type="submit" value="PUBLISH">
          <Send aria-hidden="true" size={15} />
          {pending ? "Saving…" : "Publish grade"}
        </Button>
        <Button
          disabled={pending}
          name="intent"
          type="submit"
          value="RETURN"
          variant="outline"
        >
          <RotateCcw aria-hidden="true" size={15} /> Return for revision
        </Button>
      </div>
    </form>
  );
}
