import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgPolicy,
  pgTable,
  primaryKey,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const accountStateEnum = pgEnum("account_state", [
  "PENDING",
  "ACTIVE",
  "SUSPENDED",
  "GRADUATED",
  "ARCHIVED",
]);

export const roleCodeEnum = pgEnum("role_code", [
  "STUDENT",
  "CR",
  "TEACHER",
  "ADMIN",
]);

export const semesterStateEnum = pgEnum("semester_state", [
  "PLANNED",
  "ACTIVE",
  "COMPLETED",
  "ARCHIVED",
]);

export const membershipStateEnum = pgEnum("membership_state", [
  "ACTIVE",
  "LEFT",
  "ARCHIVED",
]);

export const weekdayEnum = pgEnum("weekday", [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
]);

export const classTypeEnum = pgEnum("class_type", [
  "LECTURE",
  "LAB",
  "TUTORIAL",
  "ONLINE",
]);

export const scheduleExceptionTypeEnum = pgEnum("schedule_exception_type", [
  "CANCELLED",
  "RESCHEDULED",
  "ROOM_CHANGED",
  "EXTRA_CLASS",
  "ONLINE_CLASS",
  "TEACHER_CHANGED",
]);

export const assignmentStateEnum = pgEnum("assignment_state", [
  "DRAFT",
  "SCHEDULED",
  "PUBLISHED",
  "CLOSED",
  "ARCHIVED",
]);

export const submissionStateEnum = pgEnum("submission_state", [
  "NOT_SUBMITTED",
  "UPLOADING",
  "SUBMITTED",
  "RESUBMITTED",
  "LATE",
  "GRADED",
  "RETURNED",
  "FAILED",
]);

export const fileLifecycleEnum = pgEnum("file_lifecycle", [
  "ACTIVE",
  "READ_ONLY",
  "ARCHIVED",
  "PENDING_DELETION",
  "DELETED",
  "QUARANTINED",
]);

export const resourceCategoryEnum = pgEnum("resource_category", [
  "SYLLABUS",
  "LECTURE_SLIDES",
  "NOTES",
  "LAB_MANUAL",
  "BOOK",
  "PAST_PAPER",
  "ASSIGNMENT_MATERIAL",
  "USEFUL_LINK",
  "OTHER",
]);

export const announcementPriorityEnum = pgEnum("announcement_priority", [
  "NORMAL",
  "IMPORTANT",
  "URGENT",
]);

export const deliveryStateEnum = pgEnum("delivery_state", [
  "PENDING",
  "SENT",
  "FAILED",
]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
};

const currentUserId = sql`nullif(current_setting('request.jwt.claim.sub', true), '')::uuid`;

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    email: varchar("email", { length: 320 }).notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    registrationNumber: varchar("registration_number", { length: 80 }),
    accountState: accountStateEnum("account_state")
      .notNull()
      .default("PENDING"),
    avatarUrl: text("avatar_url"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("profiles_email_unique").on(table.email),
    uniqueIndex("profiles_registration_number_unique")
      .on(table.registrationNumber)
      .where(sql`${table.registrationNumber} is not null`),
    index("profiles_email_idx").on(table.email),
    index("profiles_registration_number_idx").on(table.registrationNumber),
    pgPolicy("profiles_read_self", {
      for: "select",
      to: "public",
      using: sql`${table.id} = ${currentUserId}`,
    }),
    pgPolicy("profiles_update_self", {
      for: "update",
      to: "public",
      using: sql`${table.id} = ${currentUserId}`,
      withCheck: sql`${table.id} = ${currentUserId}`,
    }),
  ],
).enableRLS();

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: roleCodeEnum("code").notNull().unique(),
  name: varchar("name", { length: 80 }).notNull(),
  ...timestamps,
});

export const userRoles = pgTable(
  "user_roles",
  {
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    assignedBy: uuid("assigned_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    assignedAt: timestamp("assigned_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.profileId, table.roleId] })],
);

export const departments = pgTable("departments", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: varchar("code", { length: 30 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  ...timestamps,
});

export const programs = pgTable(
  "programs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    departmentId: uuid("department_id")
      .notNull()
      .references(() => departments.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 30 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    durationSemesters: integer("duration_semesters").notNull().default(8),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("programs_department_code_unique").on(
      table.departmentId,
      table.code,
    ),
    check(
      "programs_duration_semesters_check",
      sql`${table.durationSemesters} between 1 and 16`,
    ),
  ],
);

export const batches = pgTable(
  "batches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "restrict" }),
    label: varchar("label", { length: 40 }).notNull(),
    startYear: integer("start_year").notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("batches_program_label_unique").on(
      table.programId,
      table.label,
    ),
    check("batches_start_year_check", sql`${table.startYear} >= 2000`),
  ],
);

export const semesters = pgTable(
  "semesters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => batches.id, { onDelete: "restrict" }),
    number: integer("number").notNull(),
    name: varchar("name", { length: 80 }).notNull(),
    state: semesterStateEnum("state").notNull().default("PLANNED"),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("semesters_batch_number_unique").on(
      table.batchId,
      table.number,
    ),
    index("semesters_batch_state_idx").on(table.batchId, table.state),
    check("semesters_number_check", sql`${table.number} between 1 and 16`),
    check(
      "semesters_date_order_check",
      sql`${table.endsOn} >= ${table.startsOn}`,
    ),
  ],
);

export const sections = pgTable(
  "sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    semesterId: uuid("semester_id")
      .notNull()
      .references(() => semesters.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 40 }).notNull(),
    timezone: varchar("timezone", { length: 80 })
      .notNull()
      .default("Asia/Karachi"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("sections_semester_name_unique").on(
      table.semesterId,
      table.name,
    ),
    index("sections_semester_idx").on(table.semesterId),
  ],
);

export const sectionMembers = pgTable(
  "section_members",
  {
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    state: membershipStateEnum("state").notNull().default("ACTIVE"),
    isRepresentative: boolean("is_representative").notNull().default(false),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    leftAt: timestamp("left_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.sectionId, table.profileId] }),
    index("section_members_profile_idx").on(table.profileId),
    check(
      "section_members_left_at_check",
      sql`${table.state} = 'ACTIVE' or ${table.leftAt} is not null`,
    ),
    pgPolicy("section_members_read_own", {
      for: "select",
      to: "public",
      using: sql`${table.profileId} = ${currentUserId}`,
    }),
  ],
).enableRLS();

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "restrict" }),
    semesterId: uuid("semester_id")
      .notNull()
      .references(() => semesters.id, { onDelete: "restrict" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "restrict" }),
    slug: varchar("slug", { length: 100 }).notNull().unique(),
    code: varchar("code", { length: 40 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    shortTitle: varchar("short_title", { length: 80 }).notNull(),
    description: text("description").notNull().default(""),
    credits: integer("credits").notNull(),
    color: varchar("color", { length: 24 }).notNull().default("indigo"),
    room: varchar("room", { length: 80 }),
    progress: integer("progress").notNull().default(0),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("courses_program_semester_code_unique").on(
      table.programId,
      table.semesterId,
      table.code,
    ),
    index("courses_code_idx").on(table.code),
    index("courses_semester_section_idx").on(table.semesterId, table.sectionId),
    check("courses_credits_check", sql`${table.credits} between 1 and 12`),
    check("courses_progress_check", sql`${table.progress} between 0 and 100`),
    pgPolicy("courses_read_members", {
      for: "select",
      to: "public",
      using: sql`exists (
        select 1 from section_members sm
        where sm.section_id = ${table.sectionId}
          and sm.profile_id = ${currentUserId}
          and sm.state = 'ACTIVE'
      ) or exists (
        select 1 from course_teachers ct
        where ct.course_id = ${table.id}
          and ct.teacher_id = ${currentUserId}
      )`,
    }),
  ],
).enableRLS();

export const courseTeachers = pgTable(
  "course_teachers",
  {
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    canGrade: boolean("can_grade").notNull().default(true),
    assignedAt: timestamp("assigned_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.courseId, table.teacherId] }),
    index("course_teachers_teacher_idx").on(table.teacherId),
    pgPolicy("course_teachers_read_own", {
      for: "select",
      to: "public",
      using: sql`${table.teacherId} = ${currentUserId}`,
    }),
  ],
).enableRLS();

export const courseEnrollments = pgTable(
  "course_enrollments",
  {
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    state: membershipStateEnum("state").notNull().default("ACTIVE"),
    enrolledAt: timestamp("enrolled_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.courseId, table.studentId] }),
    index("course_enrollments_student_idx").on(table.studentId),
    pgPolicy("course_enrollments_read_own", {
      for: "select",
      to: "public",
      using: sql`${table.studentId} = ${currentUserId}`,
    }),
  ],
).enableRLS();

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    provider: varchar("provider", { length: 40 }).notNull(),
    bucket: varchar("bucket", { length: 100 }).notNull(),
    objectKey: text("object_key").notNull(),
    originalName: varchar("original_name", { length: 255 }).notNull(),
    contentType: varchar("content_type", { length: 160 }).notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    checksumSha256: varchar("checksum_sha256", { length: 64 }),
    lifecycle: fileLifecycleEnum("lifecycle").notNull().default("ACTIVE"),
    scanResult: varchar("scan_result", { length: 40 }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("documents_provider_bucket_object_key_unique").on(
      table.provider,
      table.bucket,
      table.objectKey,
    ),
    index("documents_owner_object_key_idx").on(table.ownerId, table.objectKey),
    check("documents_size_positive_check", sql`${table.sizeBytes} > 0`),
    pgPolicy("documents_read_owned", {
      for: "select",
      to: "public",
      using: sql`${table.ownerId} = ${currentUserId}`,
    }),
  ],
).enableRLS();

export const syllabi = pgTable(
  "syllabi",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    documentId: uuid("document_id").references(() => documents.id, {
      onDelete: "set null",
    }),
    version: integer("version").notNull(),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    active: boolean("active").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("syllabi_course_version_unique").on(
      table.courseId,
      table.version,
    ),
    uniqueIndex("syllabi_one_active_per_course_unique")
      .on(table.courseId)
      .where(sql`${table.active} = true`),
    check("syllabi_version_check", sql`${table.version} > 0`),
  ],
);

export const syllabusTopics = pgTable(
  "syllabus_topics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    syllabusId: uuid("syllabus_id")
      .notNull()
      .references(() => syllabi.id, { onDelete: "cascade" }),
    week: integer("week").notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    uniqueIndex("syllabus_topics_week_unique").on(table.syllabusId, table.week),
    check("syllabus_topics_week_check", sql`${table.week} > 0`),
  ],
);

export const classSchedules = pgTable(
  "class_schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    weekday: weekdayEnum("weekday").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    room: varchar("room", { length: 80 }).notNull(),
    classType: classTypeEnum("class_type").notNull().default("LECTURE"),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("class_schedules_slot_unique").on(
      table.sectionId,
      table.weekday,
      table.startTime,
      table.courseId,
    ),
    index("class_schedules_section_weekday_idx").on(
      table.sectionId,
      table.weekday,
    ),
    check(
      "class_schedules_time_order_check",
      sql`${table.endTime} > ${table.startTime}`,
    ),
    pgPolicy("class_schedules_read_members", {
      for: "select",
      to: "public",
      using: sql`exists (
        select 1 from section_members sm
        where sm.section_id = ${table.sectionId}
          and sm.profile_id = ${currentUserId}
          and sm.state = 'ACTIVE'
      ) or exists (
        select 1 from course_teachers ct
        where ct.course_id = ${table.courseId}
          and ct.teacher_id = ${currentUserId}
      )`,
    }),
  ],
).enableRLS();

export const scheduleExceptions = pgTable(
  "schedule_exceptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    originalScheduleId: uuid("original_schedule_id").references(
      () => classSchedules.id,
      { onDelete: "restrict" },
    ),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    affectedDate: date("affected_date", { mode: "string" }).notNull(),
    type: scheduleExceptionTypeEnum("type").notNull(),
    newDate: date("new_date", { mode: "string" }),
    newStartTime: time("new_start_time"),
    newEndTime: time("new_end_time"),
    newRoom: varchar("new_room", { length: 80 }),
    newTeacherId: uuid("new_teacher_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    reason: text("reason").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    notificationState: deliveryStateEnum("notification_state")
      .notNull()
      .default("PENDING"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("schedule_exceptions_section_date_idx").on(
      table.sectionId,
      table.affectedDate,
    ),
    uniqueIndex("schedule_exceptions_schedule_date_unique")
      .on(table.originalScheduleId, table.affectedDate)
      .where(sql`${table.originalScheduleId} is not null`),
    check(
      "schedule_exceptions_original_check",
      sql`${table.type} = 'EXTRA_CLASS' or ${table.originalScheduleId} is not null`,
    ),
    check(
      "schedule_exceptions_reason_check",
      sql`length(trim(${table.reason})) > 0`,
    ),
    check(
      "schedule_exceptions_new_time_order_check",
      sql`${table.newEndTime} is null or ${table.newStartTime} is null or ${table.newEndTime} > ${table.newStartTime}`,
    ),
  ],
);

export const assignments = pgTable(
  "assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 120 }).notNull().unique(),
    title: varchar("title", { length: 220 }).notNull(),
    description: text("description").notNull(),
    totalMarks: integer("total_marks").notNull(),
    publishAt: timestamp("publish_at", { withTimezone: true }),
    deadline: timestamp("deadline", { withTimezone: true }).notNull(),
    lateAllowed: boolean("late_allowed").notNull().default(false),
    lateDeadline: timestamp("late_deadline", { withTimezone: true }),
    allowedFormats: jsonb("allowed_formats")
      .$type<string[]>()
      .notNull()
      .default([]),
    maxFileSizeBytes: bigint("max_file_size_bytes", { mode: "number" })
      .notNull()
      .default(10_485_760),
    multipleFilesAllowed: boolean("multiple_files_allowed")
      .notNull()
      .default(false),
    resubmissionAllowed: boolean("resubmission_allowed")
      .notNull()
      .default(false),
    maxVersions: integer("max_versions").notNull().default(1),
    state: assignmentStateEnum("state").notNull().default("DRAFT"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("assignments_course_deadline_idx").on(table.courseId, table.deadline),
    index("assignments_deadline_idx").on(table.deadline),
    check("assignments_total_marks_check", sql`${table.totalMarks} > 0`),
    check(
      "assignments_publication_deadline_check",
      sql`${table.publishAt} is null or ${table.deadline} > ${table.publishAt}`,
    ),
    check(
      "assignments_late_deadline_check",
      sql`(${table.lateAllowed} = false and ${table.lateDeadline} is null) or (${table.lateAllowed} = true and ${table.lateDeadline} > ${table.deadline})`,
    ),
    check("assignments_file_size_check", sql`${table.maxFileSizeBytes} > 0`),
    check("assignments_max_versions_check", sql`${table.maxVersions} > 0`),
    pgPolicy("assignments_read_course_members", {
      for: "select",
      to: "public",
      using: sql`exists (
        select 1 from course_enrollments ce
        where ce.course_id = ${table.courseId}
          and ce.student_id = ${currentUserId}
          and ce.state = 'ACTIVE'
      ) or exists (
        select 1 from course_teachers ct
        where ct.course_id = ${table.courseId}
          and ct.teacher_id = ${currentUserId}
      )`,
    }),
  ],
).enableRLS();

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    state: submissionStateEnum("state").notNull().default("NOT_SUBMITTED"),
    activeVersion: integer("active_version"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    grade: integer("grade"),
    feedback: text("feedback"),
    gradedBy: uuid("graded_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("submissions_assignment_student_unique").on(
      table.assignmentId,
      table.studentId,
    ),
    index("submissions_student_assignment_idx").on(
      table.studentId,
      table.assignmentId,
    ),
    check(
      "submissions_grade_nonnegative_check",
      sql`${table.grade} is null or ${table.grade} >= 0`,
    ),
    pgPolicy("submissions_read_own", {
      for: "select",
      to: "public",
      using: sql`${table.studentId} = ${currentUserId}`,
    }),
  ],
).enableRLS();

export const submissionVersions = pgTable(
  "submission_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    note: text("note"),
    submittedAt: timestamp("submitted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    isLate: boolean("is_late").notNull().default(false),
  },
  (table) => [
    uniqueIndex("submission_versions_submission_version_unique").on(
      table.submissionId,
      table.version,
    ),
    check("submission_versions_version_check", sql`${table.version} > 0`),
  ],
);

export const submissionVersionDocuments = pgTable(
  "submission_version_documents",
  {
    submissionVersionId: uuid("submission_version_id")
      .notNull()
      .references(() => submissionVersions.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "restrict" }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.submissionVersionId, table.documentId] }),
    uniqueIndex("submission_version_documents_document_unique").on(
      table.documentId,
    ),
  ],
);

export const resources = pgTable(
  "resources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    documentId: uuid("document_id").references(() => documents.id, {
      onDelete: "set null",
    }),
    title: varchar("title", { length: 220 }).notNull(),
    description: text("description"),
    category: resourceCategoryEnum("category").notNull(),
    externalUrl: text("external_url"),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("resources_course_category_idx").on(table.courseId, table.category),
    uniqueIndex("resources_document_unique")
      .on(table.documentId)
      .where(sql`${table.documentId} is not null`),
    check(
      "resources_content_check",
      sql`${table.documentId} is not null or ${table.externalUrl} is not null`,
    ),
  ],
);

export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").references(() => courses.id, {
      onDelete: "cascade",
    }),
    title: varchar("title", { length: 220 }).notNull(),
    body: text("body").notNull(),
    priority: announcementPriorityEnum("priority").notNull().default("NORMAL"),
    pinned: boolean("pinned").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => profiles.id, { onDelete: "restrict" }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("announcements_published_at_idx").on(table.publishedAt),
    index("announcements_section_published_at_idx").on(
      table.sectionId,
      table.publishedAt,
    ),
    check(
      "announcements_expiry_check",
      sql`${table.expiresAt} is null or ${table.expiresAt} > ${table.publishedAt}`,
    ),
    pgPolicy("announcements_read_members", {
      for: "select",
      to: "public",
      using: sql`exists (
        select 1 from section_members sm
        where sm.section_id = ${table.sectionId}
          and sm.profile_id = ${currentUserId}
          and sm.state = 'ACTIVE'
      ) or (${table.courseId} is not null and exists (
        select 1 from course_teachers ct
        where ct.course_id = ${table.courseId}
          and ct.teacher_id = ${currentUserId}
      ))`,
    }),
  ],
).enableRLS();

export const announcementReads = pgTable(
  "announcement_reads",
  {
    announcementId: uuid("announcement_id")
      .notNull()
      .references(() => announcements.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.announcementId, table.profileId] }),
    index("announcement_reads_profile_idx").on(table.profileId),
    pgPolicy("announcement_reads_own", {
      for: "all",
      to: "public",
      using: sql`${table.profileId} = ${currentUserId}`,
      withCheck: sql`${table.profileId} = ${currentUserId}`,
    }),
  ],
).enableRLS();

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 80 }).notNull(),
    title: varchar("title", { length: 220 }).notNull(),
    body: text("body").notNull(),
    href: text("href"),
    dedupeKey: varchar("dedupe_key", { length: 220 }),
    deliveryState: deliveryStateEnum("delivery_state")
      .notNull()
      .default("PENDING"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("notifications_recipient_dedupe_unique")
      .on(table.recipientId, table.dedupeKey)
      .where(sql`${table.dedupeKey} is not null`),
    index("notifications_recipient_created_idx").on(
      table.recipientId,
      table.createdAt,
    ),
    pgPolicy("notifications_own", {
      for: "all",
      to: "public",
      using: sql`${table.recipientId} = ${currentUserId}`,
      withCheck: sql`${table.recipientId} = ${currentUserId}`,
    }),
  ],
).enableRLS();

export const rateLimitBuckets = pgTable(
  "rate_limit_buckets",
  {
    bucketKey: varchar("bucket_key", { length: 64 }).notNull(),
    operation: varchar("operation", { length: 80 }).notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    hits: integer("hits").notNull().default(1),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({
      columns: [table.bucketKey, table.operation, table.windowStart],
    }),
    index("rate_limit_buckets_expires_idx").on(table.expiresAt),
    check("rate_limit_buckets_hits_check", sql`${table.hits} > 0`),
  ],
).enableRLS();

export const storageQuotas = pgTable(
  "storage_quotas",
  {
    profileId: uuid("profile_id")
      .primaryKey()
      .references(() => profiles.id, { onDelete: "cascade" }),
    limitBytes: bigint("limit_bytes", { mode: "number" }).notNull(),
    usedBytes: bigint("used_bytes", { mode: "number" }).notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("storage_quotas_limit_check", sql`${table.limitBytes} > 0`),
    check(
      "storage_quotas_usage_check",
      sql`${table.usedBytes} >= 0 and ${table.usedBytes} <= ${table.limitBytes}`,
    ),
    pgPolicy("storage_quotas_read_own", {
      for: "select",
      to: "public",
      using: sql`${table.profileId} = ${currentUserId}`,
    }),
  ],
).enableRLS();

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventType: varchar("event_type", { length: 100 }).notNull(),
    actorId: uuid("actor_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    targetType: varchar("target_type", { length: 80 }),
    targetId: uuid("target_id"),
    metadata: jsonb("metadata")
      .$type<Record<string, string | number | boolean | null>>()
      .notNull()
      .default({}),
    requestId: varchar("request_id", { length: 120 }),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("audit_logs_occurred_at_idx").on(table.occurredAt),
    index("audit_logs_actor_occurred_idx").on(table.actorId, table.occurredAt),
  ],
);

export type ProfileRecord = typeof profiles.$inferSelect;
export type CourseRecord = typeof courses.$inferSelect;
export type ClassScheduleRecord = typeof classSchedules.$inferSelect;
export type AssignmentRecord = typeof assignments.$inferSelect;
export type AnnouncementRecord = typeof announcements.$inferSelect;
