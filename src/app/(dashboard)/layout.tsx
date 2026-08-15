import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { INITIAL_SECTION_ID } from "@/features/auth/policy";
import { requireSectionProfile } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const profile = await requireSectionProfile(INITIAL_SECTION_ID);
  return <AppShell profile={profile}>{children}</AppShell>;
}
