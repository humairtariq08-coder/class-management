import { BookOpen, ClipboardCheck, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { AcademicManagementPanel } from "@/components/management/academic-management-panel";
import { Card } from "@/components/ui/card";
import { requireWorkspaceProfile } from "@/lib/auth/session";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { getManagementView } from "@/server/repositories/academic";

export const metadata = { title: "Teacher Workspace" };

export const dynamic = "force-dynamic";

export default async function TeacherWorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const profile = await requireWorkspaceProfile("TEACHER");
  const notices = await searchParams;
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Teaching access"
        title="Teacher Workspace"
        description="Only explicitly assigned courses are available for teacher actions."
      />
      <div className="workspace-grid">
        <Card>
          <BookOpen aria-hidden="true" size={24} />
          <h2>Assigned courses</h2>
          <p>
            {profile.teachingCourseIds.length} course assignment
            {profile.teachingCourseIds.length === 1 ? "" : "s"} in trusted
            metadata.
          </p>
        </Card>
        <Card>
          <ClipboardCheck aria-hidden="true" size={24} />
          <h2>Assessment</h2>
          <p>
            Assignment and grading workflows begin after database persistence.
          </p>
        </Card>
        <Card>
          <ShieldCheck aria-hidden="true" size={24} />
          <h2>Course boundary</h2>
          <p>
            Teacher checks require an exact course assignment on the server.
          </p>
        </Card>
      </div>
      {isDatabaseConfigured() ? (
        <AcademicManagementPanel
          workspace="TEACHER"
          data={await getManagementView(getDatabase(), profile.id, "TEACHER")}
          error={notices.error}
          success={notices.success}
        />
      ) : (
        <Card className="empty-state">
          <h2>Academic database not configured</h2>
          <p>Add DATABASE_URL to manage persistent teaching records.</p>
        </Card>
      )}
    </div>
  );
}
