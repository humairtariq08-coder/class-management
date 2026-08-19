"use client";

import {
  Bell,
  BookOpen,
  CalendarDays,
  Clock3,
  FolderOpen,
  GraduationCap,
  Home,
  Megaphone,
  MoreHorizontal,
  ShieldCheck,
  UserRound,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/features/auth/types";
import { cn } from "@/lib/utilities/cn";

const desktopLinks = [
  { href: "/", label: "Overview", icon: Home },
  { href: "/schedule", label: "Schedule", icon: Clock3 },
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/assignments", label: "Assignments", icon: FolderOpen },
  { href: "/resources", label: "Resources", icon: FolderOpen },
  { href: "/announcements", label: "Announcements", icon: Megaphone },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/profile", label: "Profile", icon: UserRound },
] as const;

const mobileLinks = [
  { href: "/", label: "Home", icon: Home },
  { href: "/schedule", label: "Schedule", icon: Clock3 },
  { href: "/assignments", label: "Assignments", icon: FolderOpen },
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/more", label: "More", icon: MoreHorizontal },
] as const;

function isActivePath(pathname: string, href: string) {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

export function DesktopNavLinks({
  roles,
  notificationCount = 0,
}: {
  roles: Role[];
  notificationCount?: number;
}) {
  const pathname = usePathname();
  const roleLinks = [
    ...(roles.includes("CR")
      ? [{ href: "/cr", label: "CR Workspace", icon: UsersRound }]
      : []),
    ...(roles.includes("TEACHER")
      ? [
          {
            href: "/teacher",
            label: "Teacher Workspace",
            icon: GraduationCap,
          },
        ]
      : []),
    ...(roles.includes("ADMIN")
      ? [{ href: "/admin", label: "Administration", icon: ShieldCheck }]
      : []),
  ];

  return (
    <nav className="desktop-nav" aria-label="Main navigation">
      {[...desktopLinks, ...roleLinks].map(({ href, icon: Icon, label }) => (
        <Link
          className={cn("nav-link", isActivePath(pathname, href) && "active")}
          href={href}
          key={href}
          aria-current={isActivePath(pathname, href) ? "page" : undefined}
        >
          <Icon aria-hidden="true" size={19} />
          <span>{label}</span>
          {label === "Announcements" && notificationCount ? (
            <span
              className="nav-count"
              aria-label={`${notificationCount} unread notifications`}
            >
              {notificationCount}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

export function MobileNavLinks({ roles }: { roles: Role[] }) {
  const pathname = usePathname();
  const hasWorkspace = roles.some((role) => role !== "STUDENT");
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {mobileLinks.map(({ href, icon: Icon, label }) => (
        <Link
          className={cn(
            "mobile-nav-link",
            isActivePath(pathname, href) && "active",
          )}
          href={href}
          key={href}
          aria-current={isActivePath(pathname, href) ? "page" : undefined}
        >
          <span className="mobile-icon-wrap">
            <Icon aria-hidden="true" size={20} />
            {label === "More" && hasWorkspace ? (
              <span
                className="mobile-unread"
                aria-label="Role workspace available"
              />
            ) : null}
          </span>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function NotificationIcon() {
  return <Bell aria-hidden="true" size={19} />;
}
