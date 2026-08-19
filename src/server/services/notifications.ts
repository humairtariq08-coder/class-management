import "server-only";

import {
  and,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lte,
  or,
} from "drizzle-orm";
import { deadlineReminderWindow } from "@/features/notifications/policy";
import type { NotificationCenterData } from "@/features/notifications/types";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import {
  announcementReads,
  assignments,
  courseEnrollments,
  courses,
  notifications,
  sectionMembers,
  submissions,
} from "@/lib/database/schema";
import { getActorAccess } from "@/server/repositories/academic";
import { getPersistentAnnouncements } from "@/server/repositories/dashboard";

async function requireActiveActor(db: ClassSyncDatabase, actorId: string) {
  const access = await getActorAccess(db, actorId);
  if (!access.active) throw new Error("An active profile is required.");
}

type NotificationPayload = {
  type: string;
  title: string;
  body: string;
  href?: string | null;
  dedupeKey: string;
  createdAt?: Date;
};

async function insertRecipientNotifications(
  db: ClassSyncDatabase,
  recipientIds: string[],
  payload: NotificationPayload,
  excludeRecipientId?: string,
) {
  const recipients = Array.from(new Set(recipientIds)).filter(
    (id) => id !== excludeRecipientId,
  );
  if (!recipients.length) return 0;
  const created = await db
    .insert(notifications)
    .values(
      recipients.map((recipientId) => ({
        recipientId,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        href: payload.href ?? null,
        dedupeKey: payload.dedupeKey,
        deliveryState: "SENT" as const,
        createdAt: payload.createdAt ?? new Date(),
      })),
    )
    .onConflictDoNothing()
    .returning({ id: notifications.id });
  return created.length;
}

export async function notifyCourseMembers(
  db: ClassSyncDatabase,
  courseId: string,
  payload: NotificationPayload,
  excludeRecipientId?: string,
) {
  const rows = await db
    .select({ id: courseEnrollments.studentId })
    .from(courseEnrollments)
    .where(
      and(
        eq(courseEnrollments.courseId, courseId),
        eq(courseEnrollments.state, "ACTIVE"),
      ),
    );
  return insertRecipientNotifications(
    db,
    rows.map((row) => row.id),
    payload,
    excludeRecipientId,
  );
}

export async function notifySectionMembers(
  db: ClassSyncDatabase,
  sectionId: string,
  payload: NotificationPayload,
  excludeRecipientId?: string,
) {
  const rows = await db
    .select({ id: sectionMembers.profileId })
    .from(sectionMembers)
    .where(
      and(
        eq(sectionMembers.sectionId, sectionId),
        eq(sectionMembers.state, "ACTIVE"),
      ),
    );
  return insertRecipientNotifications(
    db,
    rows.map((row) => row.id),
    payload,
    excludeRecipientId,
  );
}

export async function getNotificationCenterData(
  db: ClassSyncDatabase,
  actorId: string,
): Promise<NotificationCenterData> {
  await requireActiveActor(db, actorId);
  const [rows, unreadRows] = await Promise.all([
    db
      .select({
        id: notifications.id,
        type: notifications.type,
        title: notifications.title,
        body: notifications.body,
        href: notifications.href,
        readAt: notifications.readAt,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .where(eq(notifications.recipientId, actorId))
      .orderBy(desc(notifications.createdAt))
      .limit(20),
    db
      .select({ value: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.recipientId, actorId),
          isNull(notifications.readAt),
        ),
      ),
  ]);
  return {
    syncEnabled: true,
    unreadCount: Number(unreadRows[0]?.value ?? 0),
    notifications: rows.map((row) => ({
      id: row.id,
      type: row.type,
      title: row.title,
      body: row.body,
      href: row.href,
      read: Boolean(row.readAt),
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

export async function syncDeadlineReminders(
  db: ClassSyncDatabase,
  actorId: string,
  now = new Date(),
) {
  await requireActiveActor(db, actorId);
  const upperBound = new Date(now.getTime() + 72 * 3_600_000);
  const rows = await db
    .select({
      assignmentId: assignments.id,
      assignmentSlug: assignments.slug,
      assignmentTitle: assignments.title,
      courseCode: courses.code,
      deadline: assignments.deadline,
      submissionState: submissions.state,
    })
    .from(assignments)
    .innerJoin(courses, eq(courses.id, assignments.courseId))
    .innerJoin(
      courseEnrollments,
      and(
        eq(courseEnrollments.courseId, assignments.courseId),
        eq(courseEnrollments.studentId, actorId),
        eq(courseEnrollments.state, "ACTIVE"),
      ),
    )
    .leftJoin(
      submissions,
      and(
        eq(submissions.assignmentId, assignments.id),
        eq(submissions.studentId, actorId),
      ),
    )
    .where(
      and(
        eq(assignments.state, "PUBLISHED"),
        isNull(assignments.archivedAt),
        or(isNull(assignments.publishAt), lte(assignments.publishAt, now)),
        gt(assignments.deadline, now),
        lte(assignments.deadline, upperBound),
        or(
          isNull(submissions.state),
          inArray(submissions.state, [
            "NOT_SUBMITTED",
            "UPLOADING",
            "RETURNED",
            "FAILED",
          ]),
        ),
      ),
    );

  const values = rows.flatMap((row) => {
    const window = deadlineReminderWindow(row.deadline, now);
    if (!window) return [];
    return [
      {
        recipientId: actorId,
        type: "DEADLINE_REMINDER",
        title: `${row.courseCode} assignment due soon`,
        body: `${row.assignmentTitle} is due within ${window} hours.`,
        href: `/assignments#${row.assignmentSlug}`,
        dedupeKey: `deadline:${window}:${row.assignmentId}`,
        deliveryState: "SENT" as const,
        createdAt: now,
      },
    ];
  });
  if (!values.length) return 0;
  const created = await db
    .insert(notifications)
    .values(values)
    .onConflictDoNothing()
    .returning({ id: notifications.id });
  return created.length;
}

export async function markNotificationRead(
  db: ClassSyncDatabase,
  actorId: string,
  notificationId: string,
) {
  await requireActiveActor(db, actorId);
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.id, notificationId),
        eq(notifications.recipientId, actorId),
      ),
    );
}

export async function markAllNotificationsRead(
  db: ClassSyncDatabase,
  actorId: string,
) {
  await requireActiveActor(db, actorId);
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(eq(notifications.recipientId, actorId), isNull(notifications.readAt)),
    );
}

export async function markAnnouncementRead(
  db: ClassSyncDatabase,
  actorId: string,
  announcementId: string,
) {
  await requireActiveActor(db, actorId);
  const readable = await getPersistentAnnouncements(db, actorId);
  if (!readable.some((item) => item.id === announcementId)) {
    throw new Error("Announcement was not found in your academic scope.");
  }
  const readAt = new Date();
  await db.transaction(async (tx) => {
    await tx
      .insert(announcementReads)
      .values({ announcementId, profileId: actorId, readAt })
      .onConflictDoUpdate({
        target: [announcementReads.announcementId, announcementReads.profileId],
        set: { readAt },
      });
    await tx
      .update(notifications)
      .set({ readAt })
      .where(
        and(
          eq(notifications.recipientId, actorId),
          eq(notifications.dedupeKey, `announcement:${announcementId}`),
        ),
      );
  });
}
