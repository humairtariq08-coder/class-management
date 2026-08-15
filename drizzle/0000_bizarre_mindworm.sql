CREATE TYPE "public"."account_state" AS ENUM('PENDING', 'ACTIVE', 'SUSPENDED', 'GRADUATED', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."announcement_priority" AS ENUM('NORMAL', 'IMPORTANT', 'URGENT');--> statement-breakpoint
CREATE TYPE "public"."assignment_state" AS ENUM('DRAFT', 'SCHEDULED', 'PUBLISHED', 'CLOSED', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."class_type" AS ENUM('LECTURE', 'LAB', 'TUTORIAL', 'ONLINE');--> statement-breakpoint
CREATE TYPE "public"."delivery_state" AS ENUM('PENDING', 'SENT', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."file_lifecycle" AS ENUM('ACTIVE', 'READ_ONLY', 'ARCHIVED', 'PENDING_DELETION', 'DELETED', 'QUARANTINED');--> statement-breakpoint
CREATE TYPE "public"."membership_state" AS ENUM('ACTIVE', 'LEFT', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."resource_category" AS ENUM('SYLLABUS', 'LECTURE_SLIDES', 'NOTES', 'LAB_MANUAL', 'BOOK', 'PAST_PAPER', 'ASSIGNMENT_MATERIAL', 'USEFUL_LINK', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."role_code" AS ENUM('STUDENT', 'CR', 'TEACHER', 'ADMIN');--> statement-breakpoint
CREATE TYPE "public"."schedule_exception_type" AS ENUM('CANCELLED', 'RESCHEDULED', 'ROOM_CHANGED', 'EXTRA_CLASS', 'ONLINE_CLASS', 'TEACHER_CHANGED');--> statement-breakpoint
CREATE TYPE "public"."semester_state" AS ENUM('PLANNED', 'ACTIVE', 'COMPLETED', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."submission_state" AS ENUM('NOT_SUBMITTED', 'UPLOADING', 'SUBMITTED', 'RESUBMITTED', 'LATE', 'GRADED', 'RETURNED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."weekday" AS ENUM('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY');--> statement-breakpoint
CREATE TABLE "announcement_reads" (
	"announcement_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"read_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "announcement_reads_announcement_id_profile_id_pk" PRIMARY KEY("announcement_id","profile_id")
);
--> statement-breakpoint
ALTER TABLE "announcement_reads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "announcements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"section_id" uuid NOT NULL,
	"course_id" uuid,
	"title" varchar(220) NOT NULL,
	"body" text NOT NULL,
	"priority" "announcement_priority" DEFAULT 'NORMAL' NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "announcements_expiry_check" CHECK ("announcements"."expires_at" is null or "announcements"."expires_at" > "announcements"."published_at")
);
--> statement-breakpoint
CREATE TABLE "assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"slug" varchar(120) NOT NULL,
	"title" varchar(220) NOT NULL,
	"description" text NOT NULL,
	"total_marks" integer NOT NULL,
	"publish_at" timestamp with time zone,
	"deadline" timestamp with time zone NOT NULL,
	"late_allowed" boolean DEFAULT false NOT NULL,
	"late_deadline" timestamp with time zone,
	"allowed_formats" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"max_file_size_bytes" bigint DEFAULT 10485760 NOT NULL,
	"multiple_files_allowed" boolean DEFAULT false NOT NULL,
	"resubmission_allowed" boolean DEFAULT false NOT NULL,
	"max_versions" integer DEFAULT 1 NOT NULL,
	"state" "assignment_state" DEFAULT 'DRAFT' NOT NULL,
	"created_by" uuid NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assignments_slug_unique" UNIQUE("slug"),
	CONSTRAINT "assignments_total_marks_check" CHECK ("assignments"."total_marks" > 0),
	CONSTRAINT "assignments_publication_deadline_check" CHECK ("assignments"."publish_at" is null or "assignments"."deadline" > "assignments"."publish_at"),
	CONSTRAINT "assignments_late_deadline_check" CHECK (("assignments"."late_allowed" = false and "assignments"."late_deadline" is null) or ("assignments"."late_allowed" = true and "assignments"."late_deadline" > "assignments"."deadline")),
	CONSTRAINT "assignments_file_size_check" CHECK ("assignments"."max_file_size_bytes" > 0),
	CONSTRAINT "assignments_max_versions_check" CHECK ("assignments"."max_versions" > 0)
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_type" varchar(100) NOT NULL,
	"actor_id" uuid,
	"target_type" varchar(80),
	"target_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"request_id" varchar(120),
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"program_id" uuid NOT NULL,
	"label" varchar(40) NOT NULL,
	"start_year" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "batches_start_year_check" CHECK ("batches"."start_year" >= 2000)
);
--> statement-breakpoint
CREATE TABLE "class_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"section_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"teacher_id" uuid,
	"weekday" "weekday" NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"room" varchar(80) NOT NULL,
	"class_type" "class_type" DEFAULT 'LECTURE' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "class_schedules_time_order_check" CHECK ("class_schedules"."end_time" > "class_schedules"."start_time")
);
--> statement-breakpoint
CREATE TABLE "course_enrollments" (
	"course_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"state" "membership_state" DEFAULT 'ACTIVE' NOT NULL,
	"enrolled_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "course_enrollments_course_id_student_id_pk" PRIMARY KEY("course_id","student_id")
);
--> statement-breakpoint
ALTER TABLE "course_enrollments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "course_teachers" (
	"course_id" uuid NOT NULL,
	"teacher_id" uuid NOT NULL,
	"can_grade" boolean DEFAULT true NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "course_teachers_course_id_teacher_id_pk" PRIMARY KEY("course_id","teacher_id")
);
--> statement-breakpoint
ALTER TABLE "course_teachers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "courses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"program_id" uuid NOT NULL,
	"semester_id" uuid NOT NULL,
	"section_id" uuid NOT NULL,
	"slug" varchar(100) NOT NULL,
	"code" varchar(40) NOT NULL,
	"title" varchar(200) NOT NULL,
	"short_title" varchar(80) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"credits" integer NOT NULL,
	"color" varchar(24) DEFAULT 'indigo' NOT NULL,
	"room" varchar(80),
	"progress" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "courses_slug_unique" UNIQUE("slug"),
	CONSTRAINT "courses_credits_check" CHECK ("courses"."credits" between 1 and 12),
	CONSTRAINT "courses_progress_check" CHECK ("courses"."progress" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(160) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "departments_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"provider" varchar(40) NOT NULL,
	"bucket" varchar(100) NOT NULL,
	"object_key" text NOT NULL,
	"original_name" varchar(255) NOT NULL,
	"content_type" varchar(160) NOT NULL,
	"size_bytes" bigint NOT NULL,
	"checksum_sha256" varchar(64),
	"lifecycle" "file_lifecycle" DEFAULT 'ACTIVE' NOT NULL,
	"scan_result" varchar(40),
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_size_positive_check" CHECK ("documents"."size_bytes" > 0)
);
--> statement-breakpoint
ALTER TABLE "documents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipient_id" uuid NOT NULL,
	"type" varchar(80) NOT NULL,
	"title" varchar(220) NOT NULL,
	"body" text NOT NULL,
	"href" text,
	"dedupe_key" varchar(220),
	"delivery_state" "delivery_state" DEFAULT 'PENDING' NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" varchar(320) NOT NULL,
	"full_name" varchar(160) NOT NULL,
	"registration_number" varchar(80),
	"account_state" "account_state" DEFAULT 'PENDING' NOT NULL,
	"avatar_url" text,
	"last_seen_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "programs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"department_id" uuid NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(160) NOT NULL,
	"duration_semesters" integer DEFAULT 8 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "programs_duration_semesters_check" CHECK ("programs"."duration_semesters" between 1 and 16)
);
--> statement-breakpoint
CREATE TABLE "resources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"document_id" uuid,
	"title" varchar(220) NOT NULL,
	"description" text,
	"category" "resource_category" NOT NULL,
	"external_url" text,
	"uploaded_by" uuid NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resources_content_check" CHECK ("resources"."document_id" is not null or "resources"."external_url" is not null)
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" "role_code" NOT NULL,
	"name" varchar(80) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roles_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "schedule_exceptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"original_schedule_id" uuid,
	"section_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"affected_date" date NOT NULL,
	"type" "schedule_exception_type" NOT NULL,
	"new_date" date,
	"new_start_time" time,
	"new_end_time" time,
	"new_room" varchar(80),
	"new_teacher_id" uuid,
	"reason" text NOT NULL,
	"created_by" uuid NOT NULL,
	"notification_state" "delivery_state" DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "schedule_exceptions_original_check" CHECK ("schedule_exceptions"."type" = 'EXTRA_CLASS' or "schedule_exceptions"."original_schedule_id" is not null),
	CONSTRAINT "schedule_exceptions_reason_check" CHECK (length(trim("schedule_exceptions"."reason")) > 0),
	CONSTRAINT "schedule_exceptions_new_time_order_check" CHECK ("schedule_exceptions"."new_end_time" is null or "schedule_exceptions"."new_start_time" is null or "schedule_exceptions"."new_end_time" > "schedule_exceptions"."new_start_time")
);
--> statement-breakpoint
CREATE TABLE "section_members" (
	"section_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"state" "membership_state" DEFAULT 'ACTIVE' NOT NULL,
	"is_representative" boolean DEFAULT false NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"left_at" timestamp with time zone,
	CONSTRAINT "section_members_section_id_profile_id_pk" PRIMARY KEY("section_id","profile_id"),
	CONSTRAINT "section_members_left_at_check" CHECK ("section_members"."state" = 'ACTIVE' or "section_members"."left_at" is not null)
);
--> statement-breakpoint
ALTER TABLE "section_members" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"semester_id" uuid NOT NULL,
	"name" varchar(40) NOT NULL,
	"timezone" varchar(80) DEFAULT 'Asia/Karachi' NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "semesters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"name" varchar(80) NOT NULL,
	"state" "semester_state" DEFAULT 'PLANNED' NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "semesters_number_check" CHECK ("semesters"."number" between 1 and 16),
	CONSTRAINT "semesters_date_order_check" CHECK ("semesters"."ends_on" >= "semesters"."starts_on")
);
--> statement-breakpoint
CREATE TABLE "storage_quotas" (
	"profile_id" uuid PRIMARY KEY NOT NULL,
	"limit_bytes" bigint NOT NULL,
	"used_bytes" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "storage_quotas_limit_check" CHECK ("storage_quotas"."limit_bytes" > 0),
	CONSTRAINT "storage_quotas_usage_check" CHECK ("storage_quotas"."used_bytes" >= 0 and "storage_quotas"."used_bytes" <= "storage_quotas"."limit_bytes")
);
--> statement-breakpoint
ALTER TABLE "storage_quotas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "submission_version_documents" (
	"submission_version_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "submission_version_documents_submission_version_id_document_id_pk" PRIMARY KEY("submission_version_id","document_id")
);
--> statement-breakpoint
CREATE TABLE "submission_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"submission_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"note" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"is_late" boolean DEFAULT false NOT NULL,
	CONSTRAINT "submission_versions_version_check" CHECK ("submission_versions"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assignment_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"state" "submission_state" DEFAULT 'NOT_SUBMITTED' NOT NULL,
	"active_version" integer,
	"submitted_at" timestamp with time zone,
	"grade" integer,
	"feedback" text,
	"graded_by" uuid,
	"graded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submissions_grade_nonnegative_check" CHECK ("submissions"."grade" is null or "submissions"."grade" >= 0)
);
--> statement-breakpoint
ALTER TABLE "submissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "syllabi" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"document_id" uuid,
	"version" integer NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"uploaded_by" uuid NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "syllabi_version_check" CHECK ("syllabi"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "syllabus_topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"syllabus_id" uuid NOT NULL,
	"week" integer NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text,
	"completed_at" timestamp with time zone,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "syllabus_topics_week_check" CHECK ("syllabus_topics"."week" > 0)
);
--> statement-breakpoint
CREATE TABLE "user_roles" (
	"profile_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"assigned_by" uuid,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_roles_profile_id_role_id_pk" PRIMARY KEY("profile_id","role_id")
);
--> statement-breakpoint
ALTER TABLE "announcement_reads" ADD CONSTRAINT "announcement_reads_announcement_id_announcements_id_fk" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcement_reads" ADD CONSTRAINT "announcement_reads_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_profiles_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batches" ADD CONSTRAINT "batches_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_schedules" ADD CONSTRAINT "class_schedules_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_schedules" ADD CONSTRAINT "class_schedules_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_schedules" ADD CONSTRAINT "class_schedules_teacher_id_profiles_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_student_id_profiles_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_teachers" ADD CONSTRAINT "course_teachers_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_teachers" ADD CONSTRAINT "course_teachers_teacher_id_profiles_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_id_profiles_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_uploaded_by_profiles_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_exceptions" ADD CONSTRAINT "schedule_exceptions_original_schedule_id_class_schedules_id_fk" FOREIGN KEY ("original_schedule_id") REFERENCES "public"."class_schedules"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_exceptions" ADD CONSTRAINT "schedule_exceptions_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_exceptions" ADD CONSTRAINT "schedule_exceptions_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_exceptions" ADD CONSTRAINT "schedule_exceptions_new_teacher_id_profiles_id_fk" FOREIGN KEY ("new_teacher_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_exceptions" ADD CONSTRAINT "schedule_exceptions_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_members" ADD CONSTRAINT "section_members_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_members" ADD CONSTRAINT "section_members_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semesters" ADD CONSTRAINT "semesters_batch_id_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_quotas" ADD CONSTRAINT "storage_quotas_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submission_version_documents" ADD CONSTRAINT "submission_version_documents_submission_version_id_submission_versions_id_fk" FOREIGN KEY ("submission_version_id") REFERENCES "public"."submission_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submission_version_documents" ADD CONSTRAINT "submission_version_documents_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submission_versions" ADD CONSTRAINT "submission_versions_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_assignment_id_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."assignments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_student_id_profiles_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_graded_by_profiles_id_fk" FOREIGN KEY ("graded_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "syllabi" ADD CONSTRAINT "syllabi_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "syllabi" ADD CONSTRAINT "syllabi_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "syllabi" ADD CONSTRAINT "syllabi_uploaded_by_profiles_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "syllabus_topics" ADD CONSTRAINT "syllabus_topics_syllabus_id_syllabi_id_fk" FOREIGN KEY ("syllabus_id") REFERENCES "public"."syllabi"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_assigned_by_profiles_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "announcement_reads_profile_idx" ON "announcement_reads" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "announcements_published_at_idx" ON "announcements" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "announcements_section_published_at_idx" ON "announcements" USING btree ("section_id","published_at");--> statement-breakpoint
CREATE INDEX "assignments_course_deadline_idx" ON "assignments" USING btree ("course_id","deadline");--> statement-breakpoint
CREATE INDEX "assignments_deadline_idx" ON "assignments" USING btree ("deadline");--> statement-breakpoint
CREATE INDEX "audit_logs_occurred_at_idx" ON "audit_logs" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "audit_logs_actor_occurred_idx" ON "audit_logs" USING btree ("actor_id","occurred_at");--> statement-breakpoint
CREATE UNIQUE INDEX "batches_program_label_unique" ON "batches" USING btree ("program_id","label");--> statement-breakpoint
CREATE UNIQUE INDEX "class_schedules_slot_unique" ON "class_schedules" USING btree ("section_id","weekday","start_time","course_id");--> statement-breakpoint
CREATE INDEX "class_schedules_section_weekday_idx" ON "class_schedules" USING btree ("section_id","weekday");--> statement-breakpoint
CREATE INDEX "course_enrollments_student_idx" ON "course_enrollments" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "course_teachers_teacher_idx" ON "course_teachers" USING btree ("teacher_id");--> statement-breakpoint
CREATE UNIQUE INDEX "courses_program_semester_code_unique" ON "courses" USING btree ("program_id","semester_id","code");--> statement-breakpoint
CREATE INDEX "courses_code_idx" ON "courses" USING btree ("code");--> statement-breakpoint
CREATE INDEX "courses_semester_section_idx" ON "courses" USING btree ("semester_id","section_id");--> statement-breakpoint
CREATE UNIQUE INDEX "documents_provider_bucket_object_key_unique" ON "documents" USING btree ("provider","bucket","object_key");--> statement-breakpoint
CREATE INDEX "documents_owner_object_key_idx" ON "documents" USING btree ("owner_id","object_key");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_recipient_dedupe_unique" ON "notifications" USING btree ("recipient_id","dedupe_key") WHERE "notifications"."dedupe_key" is not null;--> statement-breakpoint
CREATE INDEX "notifications_recipient_created_idx" ON "notifications" USING btree ("recipient_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_email_unique" ON "profiles" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_registration_number_unique" ON "profiles" USING btree ("registration_number") WHERE "profiles"."registration_number" is not null;--> statement-breakpoint
CREATE INDEX "profiles_email_idx" ON "profiles" USING btree ("email");--> statement-breakpoint
CREATE INDEX "profiles_registration_number_idx" ON "profiles" USING btree ("registration_number");--> statement-breakpoint
CREATE UNIQUE INDEX "programs_department_code_unique" ON "programs" USING btree ("department_id","code");--> statement-breakpoint
CREATE INDEX "resources_course_category_idx" ON "resources" USING btree ("course_id","category");--> statement-breakpoint
CREATE INDEX "schedule_exceptions_section_date_idx" ON "schedule_exceptions" USING btree ("section_id","affected_date");--> statement-breakpoint
CREATE INDEX "section_members_profile_idx" ON "section_members" USING btree ("profile_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sections_semester_name_unique" ON "sections" USING btree ("semester_id","name");--> statement-breakpoint
CREATE INDEX "sections_semester_idx" ON "sections" USING btree ("semester_id");--> statement-breakpoint
CREATE UNIQUE INDEX "semesters_batch_number_unique" ON "semesters" USING btree ("batch_id","number");--> statement-breakpoint
CREATE INDEX "semesters_batch_state_idx" ON "semesters" USING btree ("batch_id","state");--> statement-breakpoint
CREATE UNIQUE INDEX "submission_versions_submission_version_unique" ON "submission_versions" USING btree ("submission_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "submissions_assignment_student_unique" ON "submissions" USING btree ("assignment_id","student_id");--> statement-breakpoint
CREATE INDEX "submissions_student_assignment_idx" ON "submissions" USING btree ("student_id","assignment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "syllabi_course_version_unique" ON "syllabi" USING btree ("course_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "syllabi_one_active_per_course_unique" ON "syllabi" USING btree ("course_id") WHERE "syllabi"."active" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "syllabus_topics_week_unique" ON "syllabus_topics" USING btree ("syllabus_id","week");--> statement-breakpoint
CREATE POLICY "announcement_reads_own" ON "announcement_reads" AS PERMISSIVE FOR ALL TO public USING ("announcement_reads"."profile_id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid) WITH CHECK ("announcement_reads"."profile_id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "course_enrollments_read_own" ON "course_enrollments" AS PERMISSIVE FOR SELECT TO public USING ("course_enrollments"."student_id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "course_teachers_read_own" ON "course_teachers" AS PERMISSIVE FOR SELECT TO public USING ("course_teachers"."teacher_id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "documents_read_owned" ON "documents" AS PERMISSIVE FOR SELECT TO public USING ("documents"."owner_id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "notifications_own" ON "notifications" AS PERMISSIVE FOR ALL TO public USING ("notifications"."recipient_id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid) WITH CHECK ("notifications"."recipient_id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "profiles_read_self" ON "profiles" AS PERMISSIVE FOR SELECT TO public USING ("profiles"."id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "profiles_update_self" ON "profiles" AS PERMISSIVE FOR UPDATE TO public USING ("profiles"."id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid) WITH CHECK ("profiles"."id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "section_members_read_own" ON "section_members" AS PERMISSIVE FOR SELECT TO public USING ("section_members"."profile_id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "storage_quotas_read_own" ON "storage_quotas" AS PERMISSIVE FOR SELECT TO public USING ("storage_quotas"."profile_id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "submissions_read_own" ON "submissions" AS PERMISSIVE FOR SELECT TO public USING ("submissions"."student_id" = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid);