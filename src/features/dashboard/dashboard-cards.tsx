import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Clock3,
  Download,
  MapPin,
  Megaphone,
  Pin,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CourseMark } from "@/components/shared/course-mark";
import { EmptyState } from "@/components/shared/states";
import {
  ScheduleChangeBadge,
  SubmissionStatusBadge,
} from "@/components/shared/status-badges";
import {
  announcements,
  courses,
  resources,
} from "@/features/academic/seed-data";
import type { Assignment, ScheduleOccurrence } from "@/features/academic/types";
import {
  courseById,
  formatAcademicDate,
  formatClassTime,
  readableCategory,
  relativeTime,
} from "@/features/academic/presentation";
import {
  formatCountdown,
  occurrenceStart,
} from "@/features/schedules/schedule-utils";

export function NextClassCard({
  occurrence,
  referenceDate,
}: {
  occurrence: ScheduleOccurrence | undefined;
  referenceDate: Date;
}) {
  if (!occurrence) {
    return (
      <EmptyState
        title="No upcoming class"
        description="The timetable has no future class in the next two weeks."
      />
    );
  }
  const course = courseById(occurrence.courseId);
  return (
    <Card className="next-class-card">
      <CardContent className="next-class-content">
        <div className="next-class-topline">
          <Badge>
            <Clock3 aria-hidden="true" size={13} /> Next class
          </Badge>
          {occurrence.exception ? (
            <ScheduleChangeBadge type={occurrence.exception.type} />
          ) : null}
        </div>
        <div className="next-class-title-row">
          <CourseMark code={course.code} color={course.color} />
          <div>
            <span>{course.code}</span>
            <h2>{course.title}</h2>
          </div>
        </div>
        <div className="next-class-meta">
          <span>
            <CalendarClock aria-hidden="true" size={17} />{" "}
            {formatAcademicDate(
              `${occurrence.date}T${occurrence.effectiveStartTime}:00+05:00`,
              { weekday: "long", day: "numeric", month: "short" },
            )}
          </span>
          <span>
            <Clock3 aria-hidden="true" size={17} />{" "}
            {formatClassTime(
              occurrence.effectiveStartTime,
              occurrence.effectiveEndTime,
            )}
          </span>
          <span>
            <MapPin aria-hidden="true" size={17} /> {occurrence.effectiveRoom}
          </span>
          <span>
            <UserRound aria-hidden="true" size={17} />{" "}
            {occurrence.effectiveTeacher}
          </span>
        </div>
        <div className="next-class-footer">
          <div>
            <strong>
              {formatCountdown(occurrenceStart(occurrence), referenceDate)}
            </strong>
            <span>{occurrence.type === "LAB" ? "Lab session" : "Lecture"}</span>
          </div>
          <Button asChild variant="outline">
            <Link href="/schedule">
              Open schedule <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function TodayScheduleCard({
  occurrences,
}: {
  occurrences: ScheduleOccurrence[];
}) {
  return (
    <Card className="dashboard-card">
      <CardHeader className="section-card-header">
        <div>
          <span className="section-icon">
            <CalendarClock aria-hidden="true" size={18} />
          </span>
          <CardTitle>Today&apos;s classes</CardTitle>
        </div>
        <Link href="/schedule">Full timetable</Link>
      </CardHeader>
      <CardContent>
        {occurrences.length === 0 ? (
          <div className="inline-empty">
            <span>Clear day</span>
            <p>
              No classes are scheduled today. Your next class is shown above.
            </p>
          </div>
        ) : (
          <ol className="timeline-list">
            {occurrences.map((occurrence) => {
              const course = courseById(occurrence.courseId);
              return (
                <li key={occurrence.id}>
                  <time>{occurrence.effectiveStartTime}</time>
                  <span className={`timeline-dot tone-${course.color}`} />
                  <div>
                    <strong>{course.title}</strong>
                    <span>
                      {occurrence.effectiveRoom} ·{" "}
                      {occurrence.type === "LAB" ? "Lab" : "Lecture"}
                    </span>
                  </div>
                  {occurrence.exception ? (
                    <ScheduleChangeBadge type={occurrence.exception.type} />
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

export function DeadlineList({
  assignments,
  referenceDate,
}: {
  assignments: Assignment[];
  referenceDate: Date;
}) {
  return (
    <Card className="dashboard-card wide-card">
      <CardHeader className="section-card-header">
        <div>
          <span className="section-icon">
            <CalendarClock aria-hidden="true" size={18} />
          </span>
          <CardTitle>Upcoming deadlines</CardTitle>
        </div>
        <Link href="/assignments">View all</Link>
      </CardHeader>
      <CardContent className="deadline-list">
        {assignments.slice(0, 3).map((assignment) => {
          const course = courseById(assignment.courseId);
          return (
            <article className="deadline-row" key={assignment.id}>
              <CourseMark code={course.code} color={course.color} />
              <div className="deadline-copy">
                <span>{course.code}</span>
                <strong>{assignment.title}</strong>
                <small>
                  Due {formatAcademicDate(assignment.deadline)} ·{" "}
                  {relativeTime(assignment.deadline, referenceDate)}
                </small>
              </div>
              <SubmissionStatusBadge state={assignment.submissionState} />
              <Button asChild variant="outline">
                <Link href={`/assignments#${assignment.id}`}>
                  {assignment.submissionState === "NOT_SUBMITTED"
                    ? "View task"
                    : "View"}
                </Link>
              </Button>
            </article>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function AnnouncementPreview() {
  return (
    <Card className="dashboard-card">
      <CardHeader className="section-card-header">
        <div>
          <span className="section-icon">
            <Megaphone aria-hidden="true" size={18} />
          </span>
          <CardTitle>Announcements</CardTitle>
        </div>
        <Link href="/announcements">See all</Link>
      </CardHeader>
      <CardContent className="compact-list">
        {announcements.slice(0, 3).map((announcement) => (
          <article className="announcement-preview" key={announcement.id}>
            <span
              className={`priority-bar priority-${announcement.priority.toLowerCase()}`}
            />
            <div>
              <div className="preview-labels">
                {announcement.pinned ? (
                  <Pin aria-label="Pinned" size={13} />
                ) : null}
                <span>{announcement.scope}</span>
                <time>{relativeTime(announcement.publishedAt)}</time>
              </div>
              <strong>{announcement.title}</strong>
              <p>{announcement.body}</p>
            </div>
            {!announcement.read ? (
              <span className="unread-mark" aria-label="Unread" />
            ) : null}
          </article>
        ))}
      </CardContent>
    </Card>
  );
}

export function RecentResources() {
  return (
    <Card className="dashboard-card">
      <CardHeader className="section-card-header">
        <div>
          <span className="section-icon">
            <BookOpen aria-hidden="true" size={18} />
          </span>
          <CardTitle>Recent resources</CardTitle>
        </div>
        <Link href="/resources">Library</Link>
      </CardHeader>
      <CardContent className="resource-preview-list">
        {resources.slice(0, 4).map((resource) => {
          const course = courses.find((item) => item.id === resource.courseId)!;
          return (
            <article key={resource.id}>
              <CourseMark code={course.code} color={course.color} />
              <div>
                <strong>{resource.title}</strong>
                <span>
                  {readableCategory(resource.category)} · {resource.fileType} ·{" "}
                  {resource.size}
                </span>
              </div>
              <span
                className="download-placeholder"
                aria-label="Download becomes available with storage integration"
              >
                <Download aria-hidden="true" size={17} />
              </span>
            </article>
          );
        })}
      </CardContent>
    </Card>
  );
}
