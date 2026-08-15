import { CalendarClock, Megaphone, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { AcademicManagementPanel } from "@/components/management/academic-management-panel";
import { Card } from "@/components/ui/card";
import { requireWorkspaceProfile } from "@/lib/auth/session";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { getManagementView } from "@/server/repositories/academic";

export const metadata = { title: "CR Workspace" };

export const dynamic = "force-dynamic";

export default async function CrWorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const profile = await requireWorkspaceProfile("CR");
  const notices = await searchParams;
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Class representative"
        title="CR Workspace"
        description="Authorized class coordination with server-enforced scope."
      />
      <div className="workspace-grid">
        <Card>
          <Megaphone aria-hidden="true" size={24} />
          <h2>Announcements</h2>
          <p>Publication tools arrive with persistent records in Phase 3.</p>
        </Card>
        <Card>
          <CalendarClock aria-hidden="true" size={24} />
          <h2>Schedule changes</h2>
          <p>
            Every future change will preserve history and record its creator.
          </p>
        </Card>
        <Card>
          <ShieldCheck aria-hidden="true" size={24} />
          <h2>Permission boundary</h2>
          <p>
            CR access never includes private submissions or grading by default.
          </p>
        </Card>
      </div>
      {isDatabaseConfigured() ? (
        <AcademicManagementPanel
          workspace="CR"
          data={await getManagementView(getDatabase(), profile.id, "CR")}
          error={notices.error}
          success={notices.success}
        />
      ) : (
        <Card className="empty-state">
          <h2>Academic database not configured</h2>
          <p>
            Add DATABASE_URL to publish persistent class coordination records.
          </p>
        </Card>
      )}
    </div>
  );
}
