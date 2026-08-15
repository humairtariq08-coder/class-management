import { Sparkles } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { getAssignments, student } from "@/features/academic/seed-data";
import type { AuthorizationProfile } from "@/features/auth/types";
import {
  AnnouncementPreview,
  DeadlineList,
  NextClassCard,
  RecentResources,
  TodayScheduleCard,
} from "@/features/dashboard/dashboard-cards";
import {
  getNextClass,
  getTodayClasses,
} from "@/features/schedules/schedule-utils";

export function DashboardContent({
  profile,
  referenceDate,
}: {
  profile: AuthorizationProfile;
  referenceDate: Date;
}) {
  const assignments = getAssignments(referenceDate).filter(
    (assignment) => assignment.status === "PUBLISHED",
  );

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={`${student.program} · ${student.semester} · ${student.section}`}
        title={`Good ${referenceDate.getHours() < 12 ? "morning" : referenceDate.getHours() < 18 ? "afternoon" : "evening"}, ${profile.fullName.split(" ")[0]}`}
        description="Here is what matters for your class right now."
        action={
          <Badge variant="success">
            <Sparkles aria-hidden="true" size={13} /> Schedule synced
          </Badge>
        }
      />
      <section className="dashboard-grid" aria-label="Student overview">
        <NextClassCard
          occurrence={getNextClass(referenceDate)}
          referenceDate={referenceDate}
        />
        <TodayScheduleCard occurrences={getTodayClasses(referenceDate)} />
        <DeadlineList assignments={assignments} referenceDate={referenceDate} />
        <AnnouncementPreview />
        <RecentResources />
      </section>
    </div>
  );
}
