"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Check, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { NotificationCenterData } from "@/features/notifications/types";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/server/actions/notifications";
import { NotificationIcon } from "./nav-links";

const formatter = new Intl.DateTimeFormat("en-PK", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Karachi",
});

export function NotificationCenter({ data }: { data: NotificationCenterData }) {
  const router = useRouter();
  useEffect(() => {
    if (!data.syncEnabled) return;
    let active = true;
    void fetch("/api/notifications/sync", {
      method: "POST",
      headers: { Accept: "application/json" },
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((result: { created?: number } | null) => {
        if (active && result?.created) router.refresh();
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [data.syncEnabled, router]);

  return (
    <details className="notification-center">
      <summary
        className="header-icon-button"
        aria-label={`${data.unreadCount} unread notifications`}
      >
        <NotificationIcon />
        {data.unreadCount ? (
          <span className="notification-dot">{data.unreadCount}</span>
        ) : null}
      </summary>
      <div className="notification-panel">
        <div className="notification-panel-header">
          <div>
            <span className="eyebrow">Updates</span>
            <strong>Notifications</strong>
          </div>
          {data.unreadCount ? (
            <form action={markAllNotificationsReadAction}>
              <Button size="sm" type="submit" variant="ghost">
                <CheckCheck aria-hidden="true" size={14} /> Mark all read
              </Button>
            </form>
          ) : null}
        </div>
        <div className="notification-list">
          {data.notifications.length ? (
            data.notifications.map((notification) => (
              <article
                className={
                  notification.read
                    ? "notification-item"
                    : "notification-item unread"
                }
                key={notification.id}
              >
                <div>
                  <strong>{notification.title}</strong>
                  <p>{notification.body}</p>
                  <time dateTime={notification.createdAt}>
                    {formatter.format(new Date(notification.createdAt))}
                  </time>
                </div>
                <div className="notification-item-actions">
                  {notification.href ? (
                    <Link href={notification.href}>Open</Link>
                  ) : null}
                  {!notification.read ? (
                    <form action={markNotificationReadAction}>
                      <input
                        name="notificationId"
                        type="hidden"
                        value={notification.id}
                      />
                      <button
                        aria-label={`Mark ${notification.title} read`}
                        type="submit"
                      >
                        <Check aria-hidden="true" size={15} />
                      </button>
                    </form>
                  ) : null}
                </div>
              </article>
            ))
          ) : (
            <p className="notification-empty">No notifications yet.</p>
          )}
        </div>
      </div>
    </details>
  );
}
