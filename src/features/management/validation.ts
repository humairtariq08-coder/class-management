import { z } from "zod";

const uuid = z.uuid();
const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required.`).max(max);

export const courseInputSchema = z.object({
  id: uuid.optional(),
  programId: uuid,
  semesterId: uuid,
  sectionId: uuid,
  slug: requiredText("Slug", 100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  code: requiredText("Course code", 40),
  title: requiredText("Title", 200),
  shortTitle: requiredText("Short title", 80),
  description: z.string().trim().max(4_000).default(""),
  credits: z.coerce.number().int().min(1).max(12),
  color: requiredText("Color", 24),
  room: z.string().trim().max(80).optional(),
});

export const scheduleInputSchema = z
  .object({
    id: uuid.optional(),
    sectionId: uuid,
    courseId: uuid,
    teacherId: z.union([uuid, z.literal("")]).optional(),
    weekday: z.enum([
      "MONDAY",
      "TUESDAY",
      "WEDNESDAY",
      "THURSDAY",
      "FRIDAY",
      "SATURDAY",
      "SUNDAY",
    ]),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    room: requiredText("Room", 80),
    classType: z.enum(["LECTURE", "LAB", "TUTORIAL", "ONLINE"]),
  })
  .refine((value) => value.endTime > value.startTime, {
    message: "End time must be after start time.",
  });

export const scheduleExceptionInputSchema = z
  .object({
    sectionId: uuid,
    courseId: uuid,
    originalScheduleId: z.union([uuid, z.literal("")]).optional(),
    affectedDate: z.iso.date(),
    type: z.enum([
      "CANCELLED",
      "RESCHEDULED",
      "ROOM_CHANGED",
      "EXTRA_CLASS",
      "ONLINE_CLASS",
      "TEACHER_CHANGED",
    ]),
    newDate: z.union([z.iso.date(), z.literal("")]).optional(),
    newStartTime: z.string().optional(),
    newEndTime: z.string().optional(),
    newRoom: z.string().trim().max(80).optional(),
    reason: requiredText("Reason", 2_000),
  })
  .refine(
    (value) =>
      value.type === "EXTRA_CLASS" || Boolean(value.originalScheduleId),
    "Select the unchanged weekly schedule for this exception.",
  );

const utcLocalDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

export const assignmentInputSchema = z
  .object({
    id: uuid.optional(),
    courseId: uuid,
    slug: requiredText("Slug", 120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    title: requiredText("Title", 220),
    description: requiredText("Description", 10_000),
    totalMarks: z.coerce.number().int().positive(),
    publishAt: z.union([utcLocalDateTime, z.literal("")]).optional(),
    deadline: utcLocalDateTime,
    lateAllowed: z.coerce.boolean().default(false),
    lateDeadline: z.string().optional(),
    allowedFormats: z
      .string()
      .max(1_000)
      .default("")
      .transform((value) =>
        Array.from(
          new Set(
            value
              .split(",")
              .map((format) => format.trim().toLowerCase())
              .filter(Boolean),
          ),
        ),
      ),
    maxFileSizeMegabytes: z.coerce.number().int().min(1).max(30).default(10),
    multipleFilesAllowed: z.coerce.boolean().default(false),
    resubmissionAllowed: z.coerce.boolean().default(false),
    maxVersions: z.coerce.number().int().min(1).max(10).default(1),
    state: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED", "CLOSED", "ARCHIVED"]),
  })
  .refine(
    (value) => !value.publishAt || value.deadline > value.publishAt,
    "Deadline must follow publication.",
  )
  .refine(
    (value) =>
      !value.lateAllowed ||
      (Boolean(value.lateDeadline) && value.lateDeadline! > value.deadline),
    "Late deadline must follow the deadline.",
  )
  .refine(
    (value) => value.resubmissionAllowed || value.maxVersions === 1,
    "Enable replacements before allowing more than one version.",
  );

export const announcementInputSchema = z.object({
  id: uuid.optional(),
  sectionId: uuid,
  courseId: z.union([uuid, z.literal("")]).optional(),
  title: requiredText("Title", 220),
  body: requiredText("Body", 10_000),
  priority: z.enum(["NORMAL", "IMPORTANT", "URGENT"]),
  pinned: z.coerce.boolean().default(false),
});

export const archiveInputSchema = z.object({
  id: uuid,
  entity: z.enum(["course", "schedule", "assignment", "announcement"]),
});

export function formObject(formData: FormData) {
  return Object.fromEntries(formData.entries());
}
