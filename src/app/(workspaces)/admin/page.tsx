import { ShieldCheck, UserCog } from "lucide-react";
import { UserAccessForm } from "@/components/auth/user-access-form";
import { AcademicManagementPanel } from "@/components/management/academic-management-panel";
import { PageHeader } from "@/components/shared/page-header";
import { RoleBadge } from "@/components/shared/role-badge";
import { Card } from "@/components/ui/card";
import { profileFromSupabaseUser } from "@/features/auth/profile";
import { requireWorkspaceProfile } from "@/lib/auth/session";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { getManagementView } from "@/server/repositories/academic";

export const metadata = { title: "Administration" };
export const dynamic = "force-dynamic";

export default async function AdministrationPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const profile = await requireWorkspaceProfile("ADMIN");
  const admin = createAdminClient();
  const [notices, result, managementData] = await Promise.all([
    searchParams,
    admin ? admin.auth.admin.listUsers({ page: 1, perPage: 50 }) : null,
    isDatabaseConfigured()
      ? getManagementView(getDatabase(), profile.id, "ADMIN")
      : null,
  ]);
  const profiles = result?.data.users.map(profileFromSupabaseUser) ?? [];

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Server-controlled authorization"
        title="Administration"
        description="Approve registrations and assign roles, section membership, and course access from trusted Supabase metadata."
      />
      <Card className="security-callout">
        <ShieldCheck aria-hidden="true" size={22} />
        <div>
          <strong>Client registration fields never grant privileges</strong>
          <p>
            Every update below re-authenticates the administrator, validates the
            request, writes through the server-only service role, and emits an
            audit event.
          </p>
        </div>
      </Card>
      {!admin ? (
        <Card className="empty-state">
          <UserCog aria-hidden="true" size={28} />
          <h2>Administrator connection not configured</h2>
          <p>
            Add the server-only Supabase service role key to review
            registrations.
          </p>
        </Card>
      ) : result?.error ? (
        <Card className="empty-state">
          <h2>User directory unavailable</h2>
          <p>
            Supabase returned an error. No authorization changes were attempted.
          </p>
        </Card>
      ) : (
        <section className="user-directory" aria-labelledby="directory-title">
          <div className="section-heading">
            <div>
              <span className="section-icon">
                <UserCog aria-hidden="true" size={18} />
              </span>
              <div>
                <h2 id="directory-title">Registration directory</h2>
                <p>
                  {profiles.length} account{profiles.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          </div>
          {profiles.map((profile) => (
            <Card className="user-access-card" key={profile.id}>
              <header>
                <div>
                  <h3>{profile.fullName}</h3>
                  <p>
                    {profile.email} ·{" "}
                    {profile.registrationNumber ?? "No registration number"}
                  </p>
                </div>
                <div className="role-list">
                  {profile.roles.map((role) => (
                    <RoleBadge key={role} role={role} />
                  ))}
                </div>
              </header>
              <UserAccessForm profile={profile} />
            </Card>
          ))}
        </section>
      )}
      {managementData ? (
        <AcademicManagementPanel
          workspace="ADMIN"
          data={managementData}
          error={notices.error}
          success={notices.success}
        />
      ) : (
        <Card className="empty-state">
          <h2>Academic database not configured</h2>
          <p>
            Add the pooled PostgreSQL DATABASE_URL to enable persistent course,
            schedule, assignment, and announcement management.
          </p>
        </Card>
      )}
    </div>
  );
}
