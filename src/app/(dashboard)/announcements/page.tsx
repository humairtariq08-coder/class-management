import { BellRing, CheckCheck, Megaphone, Pin } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { announcements } from "@/features/academic/seed-data";
import { formatAcademicDate } from "@/features/academic/presentation";
import { requireActiveProfile } from "@/lib/auth/session";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { getPersistentAnnouncements } from "@/server/repositories/dashboard";

export const metadata = { title: "Announcements" };

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  const profile = await requireActiveProfile();
  const announcementRows = isDatabaseConfigured()
    ? await getPersistentAnnouncements(getDatabase(), profile.id)
    : announcements;
  const unreadCount = announcementRows.filter((item) => !item.read).length;
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Class updates"
        title="Announcements"
        description="Pinned, course-specific and class-wide notices in one reliable feed."
        action={
          <Badge variant={unreadCount ? "warning" : "success"}>
            <BellRing aria-hidden="true" size={13} /> {unreadCount} unread
          </Badge>
        }
      />
      <section className="announcement-list" aria-label="Announcements">
        {announcementRows.map((announcement) => (
          <Card
            className={
              announcement.read
                ? "announcement-card"
                : "announcement-card unread"
            }
            key={announcement.id}
          >
            <span
              className={`announcement-icon priority-${announcement.priority.toLowerCase()}`}
            >
              <Megaphone aria-hidden="true" size={20} />
            </span>
            <div className="announcement-body">
              <div className="announcement-meta">
                <Badge
                  variant={
                    announcement.priority === "URGENT"
                      ? "danger"
                      : announcement.priority === "IMPORTANT"
                        ? "warning"
                        : "neutral"
                  }
                >
                  {announcement.priority.toLowerCase()}
                </Badge>
                <span>{announcement.scope}</span>
                <time>{formatAcademicDate(announcement.publishedAt)}</time>
              </div>
              <h2>{announcement.title}</h2>
              <p>{announcement.body}</p>
              <footer>
                <span>{announcement.author}</span>
                {announcement.pinned ? (
                  <span>
                    <Pin aria-hidden="true" size={13} /> Pinned
                  </span>
                ) : null}
                {announcement.read ? (
                  <span>
                    <CheckCheck aria-hidden="true" size={13} /> Read
                  </span>
                ) : (
                  <strong>New</strong>
                )}
              </footer>
            </div>
          </Card>
        ))}
      </section>
    </div>
  );
}
