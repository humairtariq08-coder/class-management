import Link from "next/link";
import { cn } from "@/lib/utilities/cn";

export function Brand({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      className={cn("brand", className)}
      href="/"
      aria-label="ClassSync home"
    >
      <span className="brand-mark" aria-hidden="true">
        CS
      </span>
      {compact ? null : <span>ClassSync</span>}
    </Link>
  );
}
