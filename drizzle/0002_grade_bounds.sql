CREATE OR REPLACE FUNCTION classsync_profile_has_any_role(
  checked_profile_id uuid,
  accepted_roles role_code[]
) RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM user_roles ur
    JOIN roles r ON r.id = ur.role_id
    WHERE ur.profile_id = checked_profile_id
      AND r.code = ANY (accepted_roles)
  );
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION classsync_enforce_academic_role()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  checked_profile_id uuid;
  accepted_roles role_code[];
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'section_members' THEN
      checked_profile_id := NEW.profile_id;
      accepted_roles := ARRAY['STUDENT', 'CR']::role_code[];
    WHEN 'course_enrollments' THEN
      checked_profile_id := NEW.student_id;
      accepted_roles := ARRAY['STUDENT', 'CR']::role_code[];
    WHEN 'course_teachers' THEN
      checked_profile_id := NEW.teacher_id;
      accepted_roles := ARRAY['TEACHER']::role_code[];
    ELSE
      RAISE EXCEPTION 'Unsupported role-constrained table: %', TG_TABLE_NAME;
  END CASE;

  IF NOT classsync_profile_has_any_role(checked_profile_id, accepted_roles) THEN
    RAISE EXCEPTION 'Profile % lacks a required role for %', checked_profile_id, TG_TABLE_NAME
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER section_members_role_guard
BEFORE INSERT OR UPDATE OF profile_id ON section_members
FOR EACH ROW EXECUTE FUNCTION classsync_enforce_academic_role();
--> statement-breakpoint
CREATE TRIGGER course_enrollments_role_guard
BEFORE INSERT OR UPDATE OF student_id ON course_enrollments
FOR EACH ROW EXECUTE FUNCTION classsync_enforce_academic_role();
--> statement-breakpoint
CREATE TRIGGER course_teachers_role_guard
BEFORE INSERT OR UPDATE OF teacher_id ON course_teachers
FOR EACH ROW EXECUTE FUNCTION classsync_enforce_academic_role();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION classsync_enforce_content_authority()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  actor_id uuid := NEW.created_by;
  actor_is_admin boolean;
  actor_is_teacher boolean;
  actor_is_cr boolean;
BEGIN
  actor_is_admin := classsync_profile_has_any_role(
    actor_id,
    ARRAY['ADMIN']::role_code[]
  );
  IF actor_is_admin THEN
    RETURN NEW;
  END IF;

  actor_is_teacher := classsync_profile_has_any_role(
    actor_id,
    ARRAY['TEACHER']::role_code[]
  ) AND EXISTS (
    SELECT 1 FROM course_teachers ct
    WHERE ct.teacher_id = actor_id AND ct.course_id = NEW.course_id
  );

  IF TG_TABLE_NAME = 'assignments' THEN
    IF actor_is_teacher THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Profile % cannot create an assignment for this course', actor_id
      USING ERRCODE = '42501';
  END IF;

  actor_is_cr := classsync_profile_has_any_role(
    actor_id,
    ARRAY['CR']::role_code[]
  ) AND EXISTS (
    SELECT 1 FROM section_members sm
    WHERE sm.profile_id = actor_id
      AND sm.section_id = NEW.section_id
      AND sm.state = 'ACTIVE'
      AND sm.is_representative = true
  );

  IF TG_TABLE_NAME IN ('announcements', 'schedule_exceptions')
     AND (actor_is_teacher OR actor_is_cr) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Profile % cannot create content in this academic scope', actor_id
    USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER assignments_authority_guard
BEFORE INSERT OR UPDATE OF created_by, course_id ON assignments
FOR EACH ROW EXECUTE FUNCTION classsync_enforce_content_authority();
--> statement-breakpoint
CREATE TRIGGER announcements_authority_guard
BEFORE INSERT OR UPDATE OF created_by, course_id, section_id ON announcements
FOR EACH ROW EXECUTE FUNCTION classsync_enforce_content_authority();
--> statement-breakpoint
CREATE TRIGGER schedule_exceptions_authority_guard
BEFORE INSERT OR UPDATE OF created_by, course_id, section_id ON schedule_exceptions
FOR EACH ROW EXECUTE FUNCTION classsync_enforce_content_authority();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION classsync_enforce_grade_bounds()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  assignment_total integer;
BEGIN
  IF NEW.grade IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT a.total_marks INTO assignment_total
  FROM assignments a
  WHERE a.id = NEW.assignment_id;

  IF assignment_total IS NULL OR NEW.grade > assignment_total THEN
    RAISE EXCEPTION 'Grade % exceeds assignment total %', NEW.grade, assignment_total
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER submissions_grade_bounds_guard
BEFORE INSERT OR UPDATE OF grade, assignment_id ON submissions
FOR EACH ROW EXECUTE FUNCTION classsync_enforce_grade_bounds();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION classsync_enforce_assignment_total()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM submissions s
    WHERE s.assignment_id = NEW.id
      AND s.grade IS NOT NULL
      AND s.grade > NEW.total_marks
  ) THEN
    RAISE EXCEPTION 'Assignment total cannot be below an existing grade'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER assignments_total_marks_guard
BEFORE UPDATE OF total_marks ON assignments
FOR EACH ROW EXECUTE FUNCTION classsync_enforce_assignment_total();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION classsync_enforce_exception_schedule_scope()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.original_schedule_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM class_schedules cs
    WHERE cs.id = NEW.original_schedule_id
      AND cs.course_id = NEW.course_id
      AND cs.section_id = NEW.section_id
  ) THEN
    RAISE EXCEPTION 'Schedule exception must preserve the original course and section'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER schedule_exceptions_scope_guard
BEFORE INSERT OR UPDATE OF original_schedule_id, course_id, section_id
ON schedule_exceptions
FOR EACH ROW EXECUTE FUNCTION classsync_enforce_exception_schedule_scope();
