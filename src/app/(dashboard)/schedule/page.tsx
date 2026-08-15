import { CalendarCheck, LocateFixed } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ScheduleView } from "@/features/schedules/schedule-view";
import {
  resolveWeekSchedule,
  toKarachiIsoDate,
} from "@/features/schedules/schedule-utils";

export const metadata = { title: "Schedule" };
export const dynamic = "force-dynamic";

export default function SchedulePage() {
  const referenceDate = new Date();
  const todayKey = toKarachiIsoDate(referenceDate);
  const occurrences = resolveWeekSchedule(referenceDate);
  const todayExists = occurrences.some((item) => item.date === todayKey);
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Weekly timetable"
        title="Schedule"
        description="Lectures, labs and one-time changes for the current week."
        action={
          <Button asChild variant="outline">
            <a href={todayExists ? "#today" : "#changes"}>
              <LocateFixed aria-hidden="true" size={17} /> Today
            </a>
          </Button>
        }
      />
      <div className="summary-strip">
        <span>
          <CalendarCheck aria-hidden="true" size={18} />
        </span>
        <div>
          <strong>
            {occurrences.filter((item) => item.status !== "CANCELLED").length}{" "}
            active sessions
          </strong>
          <small>Monday–Friday · Asia/Karachi</small>
        </div>
        <div>
          <strong>
            {occurrences.filter((item) => item.exception).length} changes
          </strong>
          <small>All changes are labelled</small>
        </div>
      </div>
      <ScheduleView occurrences={occurrences} todayKey={todayKey} />
    </div>
  );
}
