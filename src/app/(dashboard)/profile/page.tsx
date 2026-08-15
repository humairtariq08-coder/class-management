import {
  BookOpen,
  GraduationCap,
  IdCard,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { RoleBadge, roleLabel } from "@/components/shared/role-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { courses, student } from "@/features/academic/seed-data";
import { requireActiveProfile } from "@/lib/auth/session";
import { signOutAction } from "@/server/actions/auth";

export const metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default async function ProfilePage() {
  const profile = await requireActiveProfile();
  const visibleCourses = profile.roles.includes("ADMIN")
    ? courses.length
    : new Set([...profile.courseIds, ...profile.teachingCourseIds]).size;
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Verified account"
        title="Profile"
        description="Your identity, server-controlled roles, and enrolled academic context."
      />
      <section className="profile-grid">
        <Card className="profile-summary">
          <span className="avatar profile-avatar" aria-hidden="true">
            {initials(profile.fullName)}
          </span>
          <h2>{profile.fullName}</h2>
          <p>{profile.registrationNumber ?? "Registration pending"}</p>
          <Badge variant="success">
            <ShieldCheck aria-hidden="true" size={13} /> Active account
          </Badge>
          <div className="role-list">
            {profile.roles.map((role) => (
              <RoleBadge key={role} role={role} />
            ))}
          </div>
          <form action={signOutAction}>
            <Button variant="outline" type="submit">
              Sign out
            </Button>
          </form>
        </Card>
        <Card className="profile-details">
          <h2>Academic profile</h2>
          <dl>
            <div>
              <dt>
                <UserRound aria-hidden="true" size={17} /> Primary role
              </dt>
              <dd>
                {profile.roles[0]
                  ? roleLabel(profile.roles[0])
                  : "No role assigned"}
              </dd>
            </div>
            <div>
              <dt>
                <Mail aria-hidden="true" size={17} /> Email
              </dt>
              <dd>{profile.email}</dd>
            </div>
            <div>
              <dt>
                <IdCard aria-hidden="true" size={17} /> Registration
              </dt>
              <dd>{profile.registrationNumber ?? "Pending verification"}</dd>
            </div>
            <div>
              <dt>
                <GraduationCap aria-hidden="true" size={17} /> Program
              </dt>
              <dd>
                {student.program} · {student.semester} · {student.section}
              </dd>
            </div>
            <div>
              <dt>
                <BookOpen aria-hidden="true" size={17} /> Accessible courses
              </dt>
              <dd>{visibleCourses}</dd>
            </div>
          </dl>
        </Card>
      </section>
    </div>
  );
}
