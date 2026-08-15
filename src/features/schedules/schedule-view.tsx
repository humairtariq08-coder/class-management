import { CalendarDays, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CourseMark } from "@/components/shared/course-mark";
import { ScheduleChangeBadge } from "@/components/shared/status-badges";
import type { ScheduleOccurrence, Weekday } from "@/features/academic/types";
import { courseById, formatClassTime } from "@/features/academic/presentation";
import { WEEKDAYS } from "./schedule-utils";

const slotTimes = ["09:00", "10:30", "14:00"];

function dayLabel(day: Weekday) {
  return day.charAt(0) + day.slice(1).toLowerCase();
}

function ScheduleClassCard({
  occurrence,
  compact = false,
}: {
  occurrence: ScheduleOccurrence;
  compact?: boolean;
}) {
  const course = courseById(occurrence.courseId);
  return (
    <article
      className={`schedule-class tone-surface-${course.color}${occurrence.status === "CANCELLED" ? "cancelled" : ""}`}
    >
      <div className="schedule-class-title">
        {compact ? null : (
          <CourseMark code={course.code} color={course.color} />
        )}
        <div>
          <span>{course.code}</span>
          <strong>{course.shortTitle}</strong>
        </div>
      </div>
      <p>
        {formatClassTime(
          occurrence.effectiveStartTime,
          occurrence.effectiveEndTime,
        )}
      </p>
      <p>
        {occurrence.effectiveRoom} ·{" "}
        {occurrence.type === "LAB" ? "Lab" : "Lecture"}
      </p>
      {occurrence.exception ? (
        <ScheduleChangeBadge type={occurrence.exception.type} />
      ) : null}
    </article>
  );
}

export function ScheduleView({
  occurrences,
  todayKey,
}: {
  occurrences: ScheduleOccurrence[];
  todayKey: string;
}) {
  const datesByDay = Object.fromEntries(
    WEEKDAYS.map((day) => [
      day,
      occurrences.find((item) => item.weekday === day)?.date,
    ]),
  ) as Partial<Record<Weekday, string>>;
  const changes = occurrences.filter((item) => item.exception);

  return (
    <>
      <Card className="schedule-notice">
        <Info aria-hidden="true" size={19} />
        <div>
          <strong>
            One-time changes do not overwrite the weekly timetable.
          </strong>
          <p>
            Changed classes keep their original record and show an auditable
            exception badge.
          </p>
        </div>
      </Card>

      <section
        className="desktop-schedule"
        id="weekly-schedule"
        aria-label="Weekly timetable grid"
      >
        <div className="schedule-grid schedule-grid-header">
          <span>Time</span>
          {WEEKDAYS.map((day) => (
            <div
              className={datesByDay[day] === todayKey ? "today-column" : ""}
              id={datesByDay[day] === todayKey ? "today" : undefined}
              key={day}
            >
              <strong>{dayLabel(day)}</strong>
              <span>
                {datesByDay[day]
                  ? new Intl.DateTimeFormat("en-PK", {
                      day: "numeric",
                      month: "short",
                      timeZone: "Asia/Karachi",
                    }).format(new Date(`${datesByDay[day]}T12:00:00+05:00`))
                  : ""}
              </span>
            </div>
          ))}
        </div>
        {slotTimes.map((slot) => (
          <div className="schedule-grid schedule-grid-row" key={slot}>
            <time>{slot}</time>
            {WEEKDAYS.map((day) => {
              const classes = occurrences.filter(
                (item) =>
                  item.weekday === day && item.effectiveStartTime === slot,
              );
              return (
                <div
                  className={datesByDay[day] === todayKey ? "today-column" : ""}
                  key={day}
                >
                  {classes.map((item) => (
                    <ScheduleClassCard
                      occurrence={item}
                      compact
                      key={item.id}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </section>

      <section className="mobile-agenda" aria-label="Weekly agenda">
        {WEEKDAYS.map((day) => {
          const items = occurrences.filter((item) => item.weekday === day);
          return (
            <section
              className={
                datesByDay[day] === todayKey ? "agenda-day today" : "agenda-day"
              }
              id={datesByDay[day] === todayKey ? "today-mobile" : undefined}
              key={day}
            >
              <header>
                <div>
                  <strong>{dayLabel(day)}</strong>
                  <span>{datesByDay[day]}</span>
                </div>
                {datesByDay[day] === todayKey ? <Badge>Today</Badge> : null}
              </header>
              <div>
                {items.length ? (
                  items.map((item) => (
                    <ScheduleClassCard occurrence={item} key={item.id} />
                  ))
                ) : (
                  <p className="agenda-empty">No classes</p>
                )}
              </div>
            </section>
          );
        })}
      </section>

      <section className="change-history" id="changes">
        <div className="section-heading">
          <div>
            <span className="section-icon">
              <CalendarDays aria-hidden="true" size={18} />
            </span>
            <div>
              <h2>Schedule changes</h2>
              <p>History for the displayed week</p>
            </div>
          </div>
        </div>
        <div className="change-list">
          {changes.map((item) => {
            const course = courseById(item.courseId);
            return (
              <Card className="change-row" key={item.exception!.id}>
                <CourseMark code={course.code} color={course.color} />
                <div>
                  <div>
                    <ScheduleChangeBadge type={item.exception!.type} />
                    <time>{item.date}</time>
                  </div>
                  <strong>{course.title}</strong>
                  <p>{item.exception!.reason}</p>
                  <small>
                    By {item.exception!.creator} · Notification{" "}
                    {item.exception!.notificationState.toLowerCase()}
                  </small>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </>
  );
}
