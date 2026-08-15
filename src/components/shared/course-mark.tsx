import { cn } from "@/lib/utilities/cn";
import type { CourseColor } from "@/features/academic/types";

export function CourseMark({
  code,
  color,
  className,
}: {
  code: string;
  color: CourseColor;
  className?: string;
}) {
  return (
    <span
      className={cn("course-mark", `tone-${color}`, className)}
      aria-hidden="true"
    >
      {code.split("-")[1]}
    </span>
  );
}
