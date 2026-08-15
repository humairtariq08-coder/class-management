import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { requireActiveProfile } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const profile = await requireActiveProfile();
  return <AppShell profile={profile}>{children}</AppShell>;
}
