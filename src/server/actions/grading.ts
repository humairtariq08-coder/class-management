"use server";

import { revalidatePath } from "next/cache";
import {
  type GradingFormState,
  gradingInputSchema,
} from "@/features/grading/validation";
import { requireActiveProfile } from "@/lib/auth/session";
import { getDatabase } from "@/lib/database/client";
import { gradeSubmission } from "@/server/services/grading";
import {
  assertRateLimit,
  RATE_LIMIT_POLICIES,
} from "@/server/services/rate-limit";

export async function gradeSubmissionAction(
  _previous: GradingFormState,
  formData: FormData,
): Promise<GradingFormState> {
  const actor = await requireActiveProfile();
  const parsed = gradingInputSchema.safeParse({
    submissionId: formData.get("submissionId"),
    intent: formData.get("intent"),
    grade: formData.get("grade"),
    feedback: formData.get("feedback"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Review the marks and feedback before continuing.",
      errors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }
  try {
    const db = getDatabase();
    await assertRateLimit(db, {
      identifier: actor.id,
      operation: "grading_mutation",
      policy: RATE_LIMIT_POLICIES.mutation,
    });
    await gradeSubmission(db, actor.id, parsed.data);
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "The grade could not be saved.",
    };
  }
  revalidatePath("/assignments");
  revalidatePath("/notifications");
  return {
    status: "success",
    message:
      parsed.data.intent === "PUBLISH"
        ? "Grade published and student notified."
        : "Submission returned with feedback.",
  };
}
