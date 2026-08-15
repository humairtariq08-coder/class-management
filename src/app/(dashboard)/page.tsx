import { DashboardContent } from "@/features/dashboard/dashboard-content";
import { requireActiveProfile } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const profile = await requireActiveProfile();
  return <DashboardContent profile={profile} referenceDate={new Date()} />;
}
