import { z } from "zod";

const password = z
  .string()
  .min(10, "Use at least 10 characters.")
  .regex(/[a-z]/, "Include a lowercase letter.")
  .regex(/[A-Z]/, "Include an uppercase letter.")
  .regex(/[0-9]/, "Include a number.");

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});

export const registrationSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100),
  registrationNumber: z
    .string()
    .trim()
    .min(3, "Enter your registration number.")
    .max(40)
    .regex(/^[A-Za-z0-9/_-]+$/, "Use only letters, numbers, /, _ or -."),
  email,
  password,
});

export const resetRequestSchema = z.object({
  email,
});

export const updatePasswordSchema = z
  .object({
    password,
    confirmation: z.string(),
  })
  .refine((value) => value.password === value.confirmation, {
    path: ["confirmation"],
    message: "Passwords do not match.",
  });

export const roleAssignmentSchema = z.object({
  userId: z.uuid(),
  accountState: z.enum(["PENDING", "ACTIVE", "SUSPENDED"]),
  roles: z
    .array(z.enum(["STUDENT", "CR", "TEACHER", "ADMIN"]))
    .min(1)
    .max(4),
  sectionIds: z.array(z.string().min(1)).max(20),
  courseIds: z.array(z.string().min(1)).max(50),
  teachingCourseIds: z.array(z.string().min(1)).max(50),
});

export type AuthFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  errors?: Record<string, string[]>;
};

export const initialAuthFormState: AuthFormState = { status: "idle" };
