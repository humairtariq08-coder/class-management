import { CalendarDays, Clock3, MapPin } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getAssignments } from "@/features/academic/seed-data";
import {
  courseById,
  formatAcademicDate,
} from "@/features/academic/presentation";
import { createScheduleExceptions } from "@/features/schedules/schedule-utils";

export const metadata = { title: "Calendar" };
export const dynamic = "force-dynamic";

export default function CalendarPage() {
  const referenceDate = new Date();
  const assignments = getAssignments(referenceDate).filter(
    (item) => item.status === "PUBLISHED",
  );
  const changes = createScheduleExceptions(referenceDate);
  const events = [
    ...assignments.map((item) => ({
      id: item.id,
      date: item.deadline,
      kind: "Deadline",
      title: item.title,
      detail: courseById(item.courseId).code,
      tone: "warning",
    })),
    ...changes.map((item) => ({
      id: item.id,
      date: `${item.affectedDate}T${item.newStartTime ?? "09:00"}:00+05:00`,
      kind: "Schedule",
      title: item.type.toLowerCase().split("_").join(" "),
      detail: item.reason,
      tone: item.type === "CANCELLED" ? "danger" : "default",
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Academic timeline"
        title="Calendar"
        description="Upcoming deadlines and timetable changes, combined chronologically."
        action={
          <Badge variant="neutral">
            <CalendarDays aria-hidden="true" size={13} /> {events.length} events
          </Badge>
        }
      />
      <section className="calendar-list" aria-label="Upcoming academic events">
        {events.map((event) => (
          <Card className="calendar-event" key={event.id}>
            <time>
              <strong>
                {formatAcademicDate(event.date, { day: "2-digit" })}
              </strong>
              <span>
                {formatAcademicDate(event.date, {
                  month: "short",
                  hour: undefined,
                  minute: undefined,
                })}
              </span>
            </time>
            <span className="calendar-line" />
            <div>
              <Badge variant={event.tone as "warning" | "danger" | "default"}>
                {event.kind}
              </Badge>
              <h2>{event.title}</h2>
              <p>{event.detail}</p>
              <span>
                <Clock3 aria-hidden="true" size={14} />{" "}
                {formatAcademicDate(event.date)}{" "}
                <MapPin aria-hidden="true" size={14} /> Asia/Karachi
              </span>
            </div>
          </Card>
        ))}
      </section>
    </div>
  );
}
