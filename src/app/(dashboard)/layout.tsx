import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { INITIAL_SECTION_ID } from "@/features/auth/policy";
import { requireSectionProfile } from "@/lib/auth/session";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { getNotificationCenterData } from "@/server/services/notifications";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const profile = await requireSectionProfile(INITIAL_SECTION_ID);
  const notifications = isDatabaseConfigured()
    ? await getNotificationCenterData(getDatabase(), profile.id)
    : { syncEnabled: false, unreadCount: 0, notifications: [] };
  return (
    <AppShell notifications={notifications} profile={profile}>
      {children}
    </AppShell>
  );
}
