export const DEADLINE_REMINDER_WINDOWS = [72, 24] as const;

export type DeadlineReminderWindow = (typeof DEADLINE_REMINDER_WINDOWS)[number];

export function deadlineReminderWindow(
  deadline: Date,
  now: Date,
): DeadlineReminderWindow | null {
  const hours = (deadline.getTime() - now.getTime()) / 3_600_000;
  if (hours <= 0 || hours > 72) return null;
  return hours <= 24 ? 24 : 72;
}
