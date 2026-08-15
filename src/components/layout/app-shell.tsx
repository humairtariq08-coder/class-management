import type { ReactNode } from "react";
import { ConnectivityBanner } from "@/components/shared/connectivity-banner";
import type { AuthorizationProfile } from "@/features/auth/types";
import { MobileNavLinks } from "./nav-links";
import { Sidebar } from "./sidebar";
import { TopHeader } from "./top-header";

export function AppShell({
  children,
  profile,
}: {
  children: ReactNode;
  profile: AuthorizationProfile;
}) {
  return (
    <div className="app-shell">
      <Sidebar profile={profile} />
      <div className="app-column">
        <ConnectivityBanner />
        <TopHeader profile={profile} />
        <main className="app-content">{children}</main>
      </div>
      <MobileNavLinks roles={profile.roles} />
    </div>
  );
}
