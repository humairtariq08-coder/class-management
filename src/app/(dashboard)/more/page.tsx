import {
  ArrowRight,
  Bell,
  CalendarDays,
  FolderOpen,
  GraduationCap,
  ShieldCheck,
  UserRound,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { requireActiveProfile } from "@/lib/auth/session";

const baseLinks = [
  {
    href: "/resources",
    title: "Resources",
    description: "Notes, slides, manuals and past papers",
    icon: FolderOpen,
  },
  {
    href: "/announcements",
    title: "Announcements",
    description: "Class-wide and course updates",
    icon: Bell,
  },
  {
    href: "/calendar",
    title: "Calendar",
    description: "Deadlines and schedule changes",
    icon: CalendarDays,
  },
  {
    href: "/profile",
    title: "Profile",
    description: "Identity, roles and enrollment information",
    icon: UserRound,
  },
];

export const metadata = { title: "More" };
export const dynamic = "force-dynamic";

export default async function MorePage() {
  const profile = await requireActiveProfile();
  const links = [
    ...baseLinks,
    ...(profile.roles.includes("CR")
      ? [
          {
            href: "/cr",
            title: "CR Workspace",
            description: "Authorized class coordination",
            icon: UsersRound,
          },
        ]
      : []),
    ...(profile.roles.includes("TEACHER")
      ? [
          {
            href: "/teacher",
            title: "Teacher Workspace",
            description: "Assigned teaching tools",
            icon: GraduationCap,
          },
        ]
      : []),
    ...(profile.roles.includes("ADMIN")
      ? [
          {
            href: "/admin",
            title: "Administration",
            description: "Registration and role controls",
            icon: ShieldCheck,
          },
        ]
      : []),
  ];
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="More ClassSync"
        title="More"
        description="Additional academic tools, workspaces, and your profile."
      />
      <div className="more-list">
        {links.map(({ href, title, description, icon: Icon }) => (
          <Link href={href} key={href}>
            <Card>
              <span className="section-icon">
                <Icon aria-hidden="true" size={19} />
              </span>
              <div>
                <h2>{title}</h2>
                <p>{description}</p>
              </div>
              <ArrowRight aria-hidden="true" size={19} />
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
