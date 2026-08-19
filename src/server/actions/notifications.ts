"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActiveProfile } from "@/lib/auth/session";
import { getDatabase } from "@/lib/database/client";
import {
  markAllNotificationsRead,
  markAnnouncementRead,
  markNotificationRead,
} from "@/server/services/notifications";
import {
  assertRateLimit,
  RATE_LIMIT_POLICIES,
} from "@/server/services/rate-limit";

const idSchema = z.uuid();

export async function markNotificationReadAction(formData: FormData) {
  const actor = await requireActiveProfile();
  const id = idSchema.parse(formData.get("notificationId"));
  const db = getDatabase();
  await assertRateLimit(db, {
    identifier: actor.id,
    operation: "notification_mutation",
    policy: RATE_LIMIT_POLICIES.mutation,
  });
  await markNotificationRead(db, actor.id, id);
  revalidatePath("/", "layout");
}

export async function markAllNotificationsReadAction() {
  const actor = await requireActiveProfile();
  const db = getDatabase();
  await assertRateLimit(db, {
    identifier: actor.id,
    operation: "notification_mutation",
    policy: RATE_LIMIT_POLICIES.mutation,
  });
  await markAllNotificationsRead(db, actor.id);
  revalidatePath("/", "layout");
}

export async function markAnnouncementReadAction(formData: FormData) {
  const actor = await requireActiveProfile();
  const id = idSchema.parse(formData.get("announcementId"));
  const db = getDatabase();
  await assertRateLimit(db, {
    identifier: actor.id,
    operation: "notification_mutation",
    policy: RATE_LIMIT_POLICIES.mutation,
  });
  await markAnnouncementRead(db, actor.id, id);
  revalidatePath("/announcements");
  revalidatePath("/", "layout");
}
