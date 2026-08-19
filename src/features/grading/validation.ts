import { z } from "zod";

export const gradingInputSchema = z
  .object({
    submissionId: z.uuid(),
    intent: z.enum(["PUBLISH", "RETURN"]),
    grade: z
      .string()
      .trim()
      .transform((value) => (value === "" ? null : Number(value)))
      .refine(
        (value) => value === null || (Number.isInteger(value) && value >= 0),
        "Marks must be a whole number of zero or more.",
      ),
    feedback: z.string().trim().max(4_000),
  })
  .superRefine((value, context) => {
    if (value.intent === "PUBLISH" && value.grade === null) {
      context.addIssue({
        code: "custom",
        path: ["grade"],
        message: "Enter marks before publishing the grade.",
      });
    }
    if (value.intent === "RETURN" && value.feedback.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["feedback"],
        message: "Feedback is required when returning a submission.",
      });
    }
  });

export type GradingInput = z.infer<typeof gradingInputSchema>;

export type GradingFormState = {
  status: "idle" | "success" | "error";
  message: string;
  errors?: Record<string, string[]>;
};

export const initialGradingFormState: GradingFormState = {
  status: "idle",
  message: "",
};
