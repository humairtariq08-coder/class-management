import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/shared/brand";
import { roleLabel } from "@/components/shared/role-badge";
import type { AuthorizationProfile } from "@/features/auth/types";
import { formatKarachiDate } from "@/features/schedules/timezone";
import { NotificationIcon } from "./nav-links";
import { ThemeToggle } from "./theme-toggle";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function TopHeader({ profile }: { profile: AuthorizationProfile }) {
  const now = new Date();
  return (
    <header className="top-header">
      <Brand className="mobile-brand" />
      <div className="date-block">
        <span>Today</span>
        <time dateTime={now.toISOString()}>
          {formatKarachiDate(now, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </time>
      </div>
      <div className="header-actions">
        <ThemeToggle />
        <Link
          className="header-icon-button"
          href="/announcements"
          aria-label="View 2 unread notifications"
        >
          <NotificationIcon />
          <span className="notification-dot">2</span>
        </Link>
        <Link
          className="profile-control"
          href="/profile"
          aria-label={`Open ${profile.fullName}'s profile`}
        >
          <span className="avatar" aria-hidden="true">
            {initials(profile.fullName)}
          </span>
          <span className="profile-copy">
            <strong>{profile.fullName}</strong>
            <small>
              {profile.roles[0] ? roleLabel(profile.roles[0]) : "Member"}
            </small>
          </span>
          <ChevronDown aria-hidden="true" size={15} />
        </Link>
      </div>
    </header>
  );
}
