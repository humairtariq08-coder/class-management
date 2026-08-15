ALTER TABLE "announcements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "assignments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "class_schedules" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "courses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "schedule_exceptions_schedule_date_unique" ON "schedule_exceptions" USING btree ("original_schedule_id","affected_date") WHERE "schedule_exceptions"."original_schedule_id" is not null;--> statement-breakpoint
CREATE POLICY "announcements_read_members" ON "announcements" AS PERMISSIVE FOR SELECT TO public USING (exists (
        select 1 from section_members sm
        where sm.section_id = "announcements"."section_id"
          and sm.profile_id = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
          and sm.state = 'ACTIVE'
      ) or ("announcements"."course_id" is not null and exists (
        select 1 from course_teachers ct
        where ct.course_id = "announcements"."course_id"
          and ct.teacher_id = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      )));--> statement-breakpoint
CREATE POLICY "assignments_read_course_members" ON "assignments" AS PERMISSIVE FOR SELECT TO public USING (exists (
        select 1 from course_enrollments ce
        where ce.course_id = "assignments"."course_id"
          and ce.student_id = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
          and ce.state = 'ACTIVE'
      ) or exists (
        select 1 from course_teachers ct
        where ct.course_id = "assignments"."course_id"
          and ct.teacher_id = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      ));--> statement-breakpoint
CREATE POLICY "class_schedules_read_members" ON "class_schedules" AS PERMISSIVE FOR SELECT TO public USING (exists (
        select 1 from section_members sm
        where sm.section_id = "class_schedules"."section_id"
          and sm.profile_id = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
          and sm.state = 'ACTIVE'
      ) or exists (
        select 1 from course_teachers ct
        where ct.course_id = "class_schedules"."course_id"
          and ct.teacher_id = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      ));--> statement-breakpoint
CREATE POLICY "courses_read_members" ON "courses" AS PERMISSIVE FOR SELECT TO public USING (exists (
        select 1 from section_members sm
        where sm.section_id = "courses"."section_id"
          and sm.profile_id = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
          and sm.state = 'ACTIVE'
      ) or exists (
        select 1 from course_teachers ct
        where ct.course_id = "courses"."id"
          and ct.teacher_id = nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      ));