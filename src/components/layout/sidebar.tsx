import { GraduationCap } from "lucide-react";
import { Brand } from "@/components/shared/brand";
import { RoleBadge } from "@/components/shared/role-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AuthorizationProfile } from "@/features/auth/types";
import { signOutAction } from "@/server/actions/auth";
import { DesktopNavLinks } from "./nav-links";

export function Sidebar({
  profile,
  notificationCount = 0,
}: {
  profile: AuthorizationProfile;
  notificationCount?: number;
}) {
  return (
    <aside className="sidebar">
      <Brand />
      <div className="semester-card">
        <span>
          <GraduationCap aria-hidden="true" size={18} />
        </span>
        <div>
          <strong>BSCS · Semester 5</strong>
          <small>Section A</small>
        </div>
        <Badge variant="success">Active</Badge>
      </div>
      <DesktopNavLinks
        notificationCount={notificationCount}
        roles={profile.roles}
      />
      <div className="sidebar-roles" aria-label="Your roles">
        {profile.roles.map((role) => (
          <RoleBadge key={role} role={role} />
        ))}
      </div>
      <div className="sidebar-note">
        <strong>ClassSync is the source of truth</strong>
        <span>Access checked on every request</span>
      </div>
      <form action={signOutAction} className="sidebar-signout">
        <Button variant="outline" type="submit">
          Sign out
        </Button>
      </form>
    </aside>
  );
}
