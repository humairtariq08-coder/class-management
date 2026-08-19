import {
  Archive,
  CalendarPlus,
  ClipboardPlus,
  Megaphone,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  archiveAcademicEntityAction,
  createScheduleExceptionAction,
  saveAnnouncementAction,
  saveAssignmentAction,
  saveCourseAction,
  saveScheduleAction,
} from "@/server/actions/academic-management";
import type { getManagementView } from "@/server/repositories/academic";

type ManagementData = Awaited<ReturnType<typeof getManagementView>>;

type Props = {
  workspace: "ADMIN" | "CR" | "TEACHER";
  data: ManagementData;
  error: string | undefined;
  success: string | undefined;
};

const controlClass =
  "border-input bg-background min-h-11 w-full rounded-xl border px-3 py-2 text-sm";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      <span>{label}</span>
      {children}
    </label>
  );
}

function CourseOptions({ courses }: { courses: ManagementData["courses"] }) {
  return courses.map((course) => (
    <option key={course.id} value={course.id}>
      {course.code} — {course.title}
    </option>
  ));
}

function ArchiveForm({
  id,
  entity,
}: {
  id: string;
  entity: "course" | "schedule" | "assignment" | "announcement";
}) {
  return (
    <form action={archiveAcademicEntityAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="entity" value={entity} />
      <Button type="submit" variant="outline">
        <Archive size={16} aria-hidden="true" /> Archive
      </Button>
    </form>
  );
}

function CourseForm({
  data,
  course,
}: {
  data: ManagementData;
  course?: ManagementData["courses"][number];
}) {
  return (
    <form action={saveCourseAction} className="grid gap-3 md:grid-cols-2">
      {course && <input type="hidden" name="id" value={course.id} />}
      <Field label="Program">
        <select
          className={controlClass}
          name="programId"
          defaultValue={course?.programId}
          required
        >
          <option value="">Select program</option>
          {data.catalog.programs.map((program) => (
            <option key={program.id} value={program.id}>
              {program.code} — {program.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Semester">
        <select
          className={controlClass}
          name="semesterId"
          defaultValue={course?.semesterId}
          required
        >
          <option value="">Select semester</option>
          {data.catalog.semesters.map((semester) => (
            <option key={semester.id} value={semester.id}>
              {semester.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Section">
        <select
          className={controlClass}
          name="sectionId"
          defaultValue={course?.sectionId}
          required
        >
          <option value="">Select section</option>
          {data.catalog.sections.map((section) => (
            <option key={section.id} value={section.id}>
              Section {section.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Course code">
        <Input name="code" defaultValue={course?.code} required />
      </Field>
      <Field label="Title">
        <Input name="title" defaultValue={course?.title} required />
      </Field>
      <Field label="Short title">
        <Input name="shortTitle" defaultValue={course?.shortTitle} required />
      </Field>
      <Field label="URL slug">
        <Input
          name="slug"
          defaultValue={course?.slug}
          pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          required
        />
      </Field>
      <Field label="Credits">
        <Input
          name="credits"
          type="number"
          min={1}
          max={12}
          defaultValue={course?.credits ?? 3}
          required
        />
      </Field>
      <Field label="Color token">
        <Input name="color" defaultValue={course?.color ?? "indigo"} required />
      </Field>
      <Field label="Room">
        <Input name="room" defaultValue={course?.room ?? ""} />
      </Field>
      <label className="grid gap-1.5 text-sm font-medium md:col-span-2">
        <span>Description</span>
        <textarea
          className={controlClass}
          name="description"
          defaultValue={course?.description}
          rows={3}
        />
      </label>
      <Button type="submit" className="md:col-span-2">
        <Plus size={16} /> {course ? "Save course" : "Create course"}
      </Button>
    </form>
  );
}

function ScheduleForm({
  data,
  schedule,
}: {
  data: ManagementData;
  schedule?: ManagementData["schedules"][number];
}) {
  return (
    <form action={saveScheduleAction} className="grid gap-3 md:grid-cols-2">
      {schedule && <input type="hidden" name="id" value={schedule.id} />}
      <Field label="Course">
        <select
          className={controlClass}
          name="courseId"
          defaultValue={schedule?.courseId}
          required
        >
          <option value="">Select course</option>
          <CourseOptions courses={data.courses} />
        </select>
      </Field>
      <Field label="Section">
        <select
          className={controlClass}
          name="sectionId"
          defaultValue={schedule?.sectionId}
          required
        >
          <option value="">Select section</option>
          {data.catalog.sections.map((section) => (
            <option key={section.id} value={section.id}>
              Section {section.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Teacher">
        <select
          className={controlClass}
          name="teacherId"
          defaultValue={schedule?.teacherId ?? ""}
        >
          <option value="">Unassigned</option>
          {data.catalog.teachers.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>
              {teacher.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Weekday">
        <select
          className={controlClass}
          name="weekday"
          defaultValue={schedule?.weekday ?? "MONDAY"}
        >
          {[
            "MONDAY",
            "TUESDAY",
            "WEDNESDAY",
            "THURSDAY",
            "FRIDAY",
            "SATURDAY",
            "SUNDAY",
          ].map((day) => (
            <option key={day}>{day}</option>
          ))}
        </select>
      </Field>
      <Field label="Starts">
        <Input
          type="time"
          name="startTime"
          defaultValue={schedule?.startTime.slice(0, 5) ?? "09:00"}
          required
        />
      </Field>
      <Field label="Ends">
        <Input
          type="time"
          name="endTime"
          defaultValue={schedule?.endTime.slice(0, 5) ?? "10:30"}
          required
        />
      </Field>
      <Field label="Room">
        <Input name="room" defaultValue={schedule?.room} required />
      </Field>
      <Field label="Class type">
        <select
          className={controlClass}
          name="classType"
          defaultValue={schedule?.classType ?? "LECTURE"}
        >
          {["LECTURE", "LAB", "TUTORIAL", "ONLINE"].map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
      </Field>
      <Button type="submit" className="md:col-span-2">
        <CalendarPlus size={16} />{" "}
        {schedule ? "Save schedule" : "Create schedule"}
      </Button>
    </form>
  );
}

function AssignmentForm({
  data,
  assignment,
}: {
  data: ManagementData;
  assignment?: ManagementData["assignments"][number];
}) {
  const localDate = (date: Date | null | undefined) =>
    date ? date.toISOString().slice(0, 16) : "";
  return (
    <form action={saveAssignmentAction} className="grid gap-3 md:grid-cols-2">
      {assignment && <input type="hidden" name="id" value={assignment.id} />}
      <Field label="Course">
        <select
          className={controlClass}
          name="courseId"
          defaultValue={assignment?.courseId}
          required
        >
          <option value="">Select course</option>
          <CourseOptions courses={data.courses} />
        </select>
      </Field>
      <Field label="URL slug">
        <Input name="slug" defaultValue={assignment?.slug} required />
      </Field>
      <Field label="Title">
        <Input name="title" defaultValue={assignment?.title} required />
      </Field>
      <Field label="Total marks">
        <Input
          type="number"
          min={1}
          name="totalMarks"
          defaultValue={assignment?.totalMarks ?? 20}
          required
        />
      </Field>
      <Field label="Publish at (UTC)">
        <Input
          type="datetime-local"
          name="publishAt"
          defaultValue={localDate(assignment?.publishAt)}
        />
      </Field>
      <Field label="Deadline (UTC)">
        <Input
          type="datetime-local"
          name="deadline"
          defaultValue={localDate(assignment?.deadline)}
          required
        />
      </Field>
      <Field label="State">
        <select
          className={controlClass}
          name="state"
          defaultValue={assignment?.state ?? "DRAFT"}
        >
          {["DRAFT", "SCHEDULED", "PUBLISHED", "CLOSED", "ARCHIVED"].map(
            (state) => (
              <option key={state}>{state}</option>
            ),
          )}
        </select>
      </Field>
      <Field label="Late deadline (UTC)">
        <Input
          type="datetime-local"
          name="lateDeadline"
          defaultValue={localDate(assignment?.lateDeadline)}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="lateAllowed"
          defaultChecked={assignment?.lateAllowed}
        />{" "}
        Accept late work
      </label>
      <Field label="Allowed formats (comma-separated MIME or extension)">
        <Input
          name="allowedFormats"
          defaultValue={
            assignment?.allowedFormats.join(", ") ?? "application/pdf"
          }
          placeholder="application/pdf, zip"
        />
      </Field>
      <Field label="Maximum file size (MB)">
        <Input
          type="number"
          min={1}
          max={30}
          name="maxFileSizeMegabytes"
          defaultValue={
            assignment ? assignment.maxFileSizeBytes / 1024 / 1024 : 10
          }
          required
        />
      </Field>
      <Field label="Maximum submission versions">
        <Input
          type="number"
          min={1}
          max={10}
          name="maxVersions"
          defaultValue={assignment?.maxVersions ?? 1}
          required
        />
      </Field>
      <div className="grid gap-2">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            name="multipleFilesAllowed"
            defaultChecked={assignment?.multipleFilesAllowed}
          />
          Allow multiple files
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            name="resubmissionAllowed"
            defaultChecked={assignment?.resubmissionAllowed}
          />
          Allow replacement versions
        </label>
      </div>
      <label className="grid gap-1.5 text-sm font-medium md:col-span-2">
        <span>Description</span>
        <textarea
          className={controlClass}
          name="description"
          defaultValue={assignment?.description}
          rows={4}
          required
        />
      </label>
      <Button type="submit" className="md:col-span-2">
        <ClipboardPlus size={16} />{" "}
        {assignment ? "Save assignment" : "Create assignment"}
      </Button>
    </form>
  );
}

function AnnouncementForm({
  data,
  announcement,
}: {
  data: ManagementData;
  announcement?: ManagementData["announcements"][number];
}) {
  return (
    <form action={saveAnnouncementAction} className="grid gap-3 md:grid-cols-2">
      {announcement && (
        <input type="hidden" name="id" value={announcement.id} />
      )}
      <Field label="Section">
        <select
          className={controlClass}
          name="sectionId"
          defaultValue={announcement?.sectionId}
          required
        >
          <option value="">Select section</option>
          {data.catalog.sections.map((section) => (
            <option key={section.id} value={section.id}>
              Section {section.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Course (optional)">
        <select
          className={controlClass}
          name="courseId"
          defaultValue={announcement?.courseId ?? ""}
        >
          <option value="">Whole section</option>
          <CourseOptions courses={data.courses} />
        </select>
      </Field>
      <Field label="Title">
        <Input name="title" defaultValue={announcement?.title} required />
      </Field>
      <Field label="Priority">
        <select
          className={controlClass}
          name="priority"
          defaultValue={announcement?.priority ?? "NORMAL"}
        >
          {["NORMAL", "IMPORTANT", "URGENT"].map((priority) => (
            <option key={priority}>{priority}</option>
          ))}
        </select>
      </Field>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="pinned"
          defaultChecked={announcement?.pinned}
        />{" "}
        Pin announcement
      </label>
      <label className="grid gap-1.5 text-sm font-medium md:col-span-2">
        <span>Message</span>
        <textarea
          className={controlClass}
          name="body"
          defaultValue={announcement?.body}
          rows={4}
          required
        />
      </label>
      <Button type="submit" className="md:col-span-2">
        <Megaphone size={16} />{" "}
        {announcement ? "Save announcement" : "Publish announcement"}
      </Button>
    </form>
  );
}

function ExceptionForm({ data }: { data: ManagementData }) {
  return (
    <form
      action={createScheduleExceptionAction}
      className="grid gap-3 md:grid-cols-2"
    >
      <Field label="Schedule">
        <select className={controlClass} name="originalScheduleId">
          <option value="">Extra class (no original)</option>
          {data.schedules
            .filter((row) => row.active)
            .map((row) => (
              <option key={row.id} value={row.id}>
                {row.courseCode} — {row.weekday} {row.startTime.slice(0, 5)}
              </option>
            ))}
        </select>
      </Field>
      <Field label="Course">
        <select className={controlClass} name="courseId" required>
          <option value="">Select course</option>
          <CourseOptions courses={data.courses} />
        </select>
      </Field>
      <Field label="Section">
        <select className={controlClass} name="sectionId" required>
          <option value="">Select section</option>
          {data.catalog.sections.map((section) => (
            <option key={section.id} value={section.id}>
              Section {section.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Affected date">
        <Input type="date" name="affectedDate" required />
      </Field>
      <Field label="Change type">
        <select className={controlClass} name="type">
          {[
            "CANCELLED",
            "RESCHEDULED",
            "ROOM_CHANGED",
            "EXTRA_CLASS",
            "ONLINE_CLASS",
            "TEACHER_CHANGED",
          ].map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
      </Field>
      <Field label="New date">
        <Input type="date" name="newDate" />
      </Field>
      <Field label="New start">
        <Input type="time" name="newStartTime" />
      </Field>
      <Field label="New end">
        <Input type="time" name="newEndTime" />
      </Field>
      <Field label="New room">
        <Input name="newRoom" />
      </Field>
      <label className="grid gap-1.5 text-sm font-medium md:col-span-2">
        <span>Reason</span>
        <textarea className={controlClass} name="reason" rows={3} required />
      </label>
      <Button type="submit" className="md:col-span-2">
        <CalendarPlus size={16} /> Publish schedule change
      </Button>
    </form>
  );
}

export function AcademicManagementPanel({
  workspace,
  data,
  error,
  success,
}: Props) {
  const canAdminister = workspace === "ADMIN";
  const canAssign = workspace !== "CR";
  return (
    <div className="grid gap-6">
      {(error || success) && (
        <div
          className={`form-feedback ${error ? "error" : "success"}`}
          role="status"
        >
          {error ?? success}
        </div>
      )}
      {canAdminister && (
        <Card>
          <CardHeader>
            <CardTitle>Course catalog</CardTitle>
            <CardDescription>
              Create institutional course records. Existing records can be
              edited or archived below.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CourseForm data={data} />
          </CardContent>
        </Card>
      )}
      {canAdminister && (
        <Card>
          <CardHeader>
            <CardTitle>Weekly timetable</CardTitle>
            <CardDescription>
              Manage stable weekly schedule records; exceptions preserve
              historical changes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScheduleForm data={data} />
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Schedule change</CardTitle>
          <CardDescription>
            Publish a dated exception without overwriting the weekly timetable.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ExceptionForm data={data} />
        </CardContent>
      </Card>
      {canAssign && (
        <Card>
          <CardHeader>
            <CardTitle>Assignments</CardTitle>
            <CardDescription>
              Teachers are restricted to explicitly assigned courses.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AssignmentForm data={data} />
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Announcements</CardTitle>
          <CardDescription>
            CRs publish only to their represented section; teachers publish only
            to assigned courses.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AnnouncementForm data={data} />
        </CardContent>
      </Card>

      <section className="grid gap-3" aria-labelledby="managed-records-title">
        <h2 id="managed-records-title" className="text-xl font-bold">
          Managed records
        </h2>
        {canAdminister &&
          data.courses.map((course) => (
            <Card key={course.id}>
              <CardHeader>
                <CardTitle>
                  {course.code} · {course.title}
                </CardTitle>
                <CardDescription>
                  {course.archivedAt
                    ? "Archived"
                    : `${course.credits} credits · ${course.room ?? "No room"}`}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                <details>
                  <summary className="cursor-pointer font-semibold">
                    Edit course
                  </summary>
                  <div className="mt-4">
                    <CourseForm data={data} course={course} />
                  </div>
                </details>
                {!course.archivedAt && (
                  <ArchiveForm id={course.id} entity="course" />
                )}
              </CardContent>
            </Card>
          ))}
        {canAdminister &&
          data.schedules.map((schedule) => (
            <Card key={schedule.id}>
              <CardHeader>
                <CardTitle>
                  {schedule.courseCode} · {schedule.weekday}
                </CardTitle>
                <CardDescription>
                  {schedule.startTime.slice(0, 5)}–
                  {schedule.endTime.slice(0, 5)} · {schedule.room} ·{" "}
                  {schedule.active ? "Active" : "Archived"}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                <details>
                  <summary className="cursor-pointer font-semibold">
                    Edit schedule
                  </summary>
                  <div className="mt-4">
                    <ScheduleForm data={data} schedule={schedule} />
                  </div>
                </details>
                {schedule.active && (
                  <ArchiveForm id={schedule.id} entity="schedule" />
                )}
              </CardContent>
            </Card>
          ))}
        {canAssign &&
          data.assignments.map((assignment) => (
            <Card key={assignment.id}>
              <CardHeader>
                <CardTitle>
                  {assignment.courseCode} · {assignment.title}
                </CardTitle>
                <CardDescription>
                  {assignment.state} · due {assignment.deadline.toISOString()}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                <details>
                  <summary className="cursor-pointer font-semibold">
                    Edit assignment
                  </summary>
                  <div className="mt-4">
                    <AssignmentForm data={data} assignment={assignment} />
                  </div>
                </details>
                {!assignment.archivedAt && (
                  <ArchiveForm id={assignment.id} entity="assignment" />
                )}
              </CardContent>
            </Card>
          ))}
        {data.announcements.map((announcement) => (
          <Card key={announcement.id}>
            <CardHeader>
              <CardTitle>{announcement.title}</CardTitle>
              <CardDescription>
                {announcement.priority} ·{" "}
                {announcement.publishedAt.toISOString()}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <p className="text-sm">{announcement.body}</p>
              <details>
                <summary className="cursor-pointer font-semibold">
                  Edit announcement
                </summary>
                <div className="mt-4">
                  <AnnouncementForm data={data} announcement={announcement} />
                </div>
              </details>
              {!announcement.archivedAt && (
                <ArchiveForm id={announcement.id} entity="announcement" />
              )}
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}
