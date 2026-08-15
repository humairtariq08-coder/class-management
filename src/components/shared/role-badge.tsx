import { Badge } from "@/components/ui/badge";
import type { Role } from "@/features/auth/types";

const labels: Record<Role, string> = {
  STUDENT: "Student",
  CR: "Class representative",
  TEACHER: "Teacher",
  ADMIN: "Administrator",
};

export function roleLabel(role: Role): string {
  return labels[role];
}

export function RoleBadge({ role }: { role: Role }) {
  return (
    <Badge
      variant={
        role === "ADMIN"
          ? "warning"
          : role === "TEACHER"
            ? "success"
            : "default"
      }
    >
      {labels[role]}
    </Badge>
  );
}
