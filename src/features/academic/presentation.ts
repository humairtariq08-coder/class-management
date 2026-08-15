import { formatDistanceStrict } from "date-fns";
import { courses } from "./seed-data";

export function courseById(courseId: string) {
  const course = courses.find((candidate) => candidate.id === courseId);
  if (!course) throw new Error(`Unknown seeded course: ${courseId}`);
  return course;
}

export function formatClassTime(startTime: string, endTime: string) {
  const format = (time: string) => {
    const [hour = 0, minute = 0] = time.split(":").map(Number);
    const suffix = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 || 12;
    return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
  };
  return `${format(startTime)}–${format(endTime)}`;
}

export function formatAcademicDate(
  iso: string,
  options?: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    ...options,
  }).format(new Date(iso));
}

export function relativeTime(iso: string, referenceDate = new Date()) {
  return formatDistanceStrict(new Date(iso), referenceDate, {
    addSuffix: true,
  });
}

export function readableCategory(category: string) {
  return category
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
