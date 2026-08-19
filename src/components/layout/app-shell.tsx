import type { ReactNode } from "react";
import { ConnectivityBanner } from "@/components/shared/connectivity-banner";
import type { AuthorizationProfile } from "@/features/auth/types";
import type { NotificationCenterData } from "@/features/notifications/types";
import { MobileNavLinks } from "./nav-links";
import { Sidebar } from "./sidebar";
import { TopHeader } from "./top-header";

export function AppShell({
  children,
  profile,
  notifications,
}: {
  children: ReactNode;
  profile: AuthorizationProfile;
  notifications: NotificationCenterData;
}) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Sidebar
        notificationCount={notifications.unreadCount}
        profile={profile}
      />
      <div className="app-column">
        <ConnectivityBanner />
        <TopHeader notifications={notifications} profile={profile} />
        <main className="app-content" id="main-content">
          {children}
        </main>
      </div>
      <MobileNavLinks roles={profile.roles} />
    </div>
  );
}
