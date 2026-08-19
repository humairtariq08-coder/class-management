import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { profileFromSupabaseUser } from "@/features/auth/profile";
import {
  activeAccountDecision,
  courseAccessDecision,
  sectionAccessDecision,
  workspaceAccessDecision,
} from "@/features/auth/policy";
import type { AuthorizationProfile, Workspace } from "@/features/auth/types";
import { createClient } from "@/lib/supabase/server";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { synchronizeAuthorizationProfile } from "@/server/repositories/identity-sync";

export const getCurrentProfile = cache(
  async (): Promise<AuthorizationProfile | null> => {
    const supabase = await createClient();
    if (!supabase) return null;

    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    const profile = profileFromSupabaseUser(data.user);
    if (isDatabaseConfigured()) {
      try {
        await synchronizeAuthorizationProfile(getDatabase(), profile);
      } catch (syncError) {
        console.error("classsync.identity_sync_failed", {
          userId: profile.id,
          error:
            syncError instanceof Error ? syncError.name : "UnknownSyncError",
        });
      }
    }
    return profile;
  },
);

export async function requireActiveProfile(): Promise<AuthorizationProfile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const decision = activeAccountDecision(profile);
  if (!decision.allowed) {
    if (
      decision.reason === "EMAIL_NOT_VERIFIED" ||
      profile.accountState === "PENDING"
    ) {
      redirect("/pending");
    }
    redirect("/account-restricted");
  }
  return profile;
}

export async function requireSectionProfile(
  sectionId: string,
): Promise<AuthorizationProfile> {
  const profile = await requireActiveProfile();
  if (!sectionAccessDecision(profile, sectionId).allowed) {
    redirect("/unauthorized");
  }
  return profile;
}

export async function requireCourseProfile(
  courseId: string,
  mode: "read" | "teach" = "read",
): Promise<AuthorizationProfile> {
  const profile = await requireActiveProfile();
  if (!courseAccessDecision(profile, courseId, mode).allowed) {
    redirect("/unauthorized");
  }
  return profile;
}

export async function requireWorkspaceProfile(
  workspace: Workspace,
): Promise<AuthorizationProfile> {
  const profile = await requireActiveProfile();
  if (!workspaceAccessDecision(profile, workspace).allowed) {
    redirect("/unauthorized");
  }
  return profile;
}
