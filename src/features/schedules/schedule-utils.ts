import { formatDistanceStrict } from "date-fns";
import { courses, weeklySchedule } from "@/features/academic/seed-data";
import type {
  ScheduleEntry,
  ScheduleException,
  ScheduleOccurrence,
  Weekday,
} from "@/features/academic/types";
import {
  addKarachiDays,
  DEFAULT_TIMEZONE,
  formatKarachiDate,
  getKarachiParts,
  toKarachiIsoDate,
} from "./timezone";

export {
  addKarachiDays,
  DEFAULT_TIMEZONE,
  formatKarachiDate,
  toKarachiIsoDate,
};
export const WEEKDAYS: Weekday[] = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
];

const weekdayIndex: Record<Weekday, number> = {
  SUNDAY: 0,
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
};

export function getWeekDateKeys(referenceDate: Date): Record<Weekday, string> {
  const parts = getKarachiParts(referenceDate);
  const weekday = parts.weekday as Weekday;
  const mondayOffset = -((weekdayIndex[weekday] + 6) % 7);
  const monday = addKarachiDays(referenceDate, mondayOffset);
  const result = {} as Record<Weekday, string>;

  (Object.keys(weekdayIndex) as Weekday[]).forEach((weekday) => {
    const offset = (weekdayIndex[weekday] + 6) % 7;
    result[weekday] = toKarachiIsoDate(addKarachiDays(monday, offset));
  });

  return result;
}

export function createScheduleExceptions(
  referenceDate: Date,
): ScheduleException[] {
  const dates = getWeekDateKeys(referenceDate);
  return [
    {
      id: `room-${dates.MONDAY}`,
      originalScheduleId: "mon-db",
      affectedDate: dates.MONDAY,
      type: "ROOM_CHANGED",
      newRoom: "Seminar Room B",
      reason: "Room 204 is reserved for an accreditation visit.",
      creator: "Ali Raza · CR",
      createdAt: `${dates.SATURDAY}T17:30:00+05:00`,
      notificationState: "SENT",
    },
    {
      id: `cancel-${dates.TUESDAY}`,
      originalScheduleId: "tue-cn",
      affectedDate: dates.TUESDAY,
      type: "CANCELLED",
      reason: "Faculty meeting during the scheduled lecture slot.",
      creator: "Engr. Hamza Malik",
      createdAt: `${dates.SATURDAY}T14:10:00+05:00`,
      notificationState: "SENT",
    },
    {
      id: `extra-${dates.THURSDAY}`,
      originalScheduleId: null,
      affectedDate: dates.THURSDAY,
      type: "EXTRA_CLASS",
      courseId: "quality-assurance",
      newStartTime: "14:00",
      newEndTime: "15:15",
      newRoom: "Room 203",
      reason: "Make-up session for the assessment workshop.",
      creator: "Dr. Sana Ahmed",
      createdAt: `${dates.MONDAY}T12:15:00+05:00`,
      notificationState: "SENT",
    },
  ];
}

function occurrenceFromEntry(
  entry: ScheduleEntry,
  date: string,
  exception?: ScheduleException,
): ScheduleOccurrence {
  return {
    ...entry,
    date,
    ...(exception ? { exception } : {}),
    effectiveStartTime: exception?.newStartTime ?? entry.startTime,
    effectiveEndTime: exception?.newEndTime ?? entry.endTime,
    effectiveRoom: exception?.newRoom ?? entry.room,
    effectiveTeacher: exception?.newTeacher ?? entry.teacher,
    status: exception?.type ?? "SCHEDULED",
  };
}

export function resolveWeekSchedule(referenceDate: Date): ScheduleOccurrence[] {
  const dates = getWeekDateKeys(referenceDate);
  const exceptions = createScheduleExceptions(referenceDate);
  const occurrences = weeklySchedule.map((entry) => {
    const date = dates[entry.weekday];
    const exception = exceptions.find(
      (candidate) =>
        candidate.originalScheduleId === entry.id &&
        candidate.affectedDate === date,
    );
    return occurrenceFromEntry(entry, date, exception);
  });

  for (const exception of exceptions) {
    if (exception.type !== "EXTRA_CLASS" || !exception.courseId) continue;
    const course = courses.find(
      (candidate) => candidate.id === exception.courseId,
    );
    if (!course) continue;
    occurrences.push(
      occurrenceFromEntry(
        {
          id: exception.id,
          courseId: course.id,
          weekday: getKarachiParts(
            new Date(`${exception.affectedDate}T12:00:00+05:00`),
          ).weekday as Weekday,
          startTime: exception.newStartTime ?? "14:00",
          endTime: exception.newEndTime ?? "15:15",
          room: exception.newRoom ?? course.room,
          teacher: course.teacher,
          type: "LECTURE",
        },
        exception.affectedDate,
        exception,
      ),
    );
  }

  return occurrences.sort((a, b) =>
    `${a.date}T${a.effectiveStartTime}`.localeCompare(
      `${b.date}T${b.effectiveStartTime}`,
    ),
  );
}

export function occurrenceStart(occurrence: ScheduleOccurrence): Date {
  return new Date(
    `${occurrence.date}T${occurrence.effectiveStartTime}:00+05:00`,
  );
}

export function getTodayClasses(referenceDate: Date): ScheduleOccurrence[] {
  const dateKey = toKarachiIsoDate(referenceDate);
  return resolveWeekSchedule(referenceDate).filter(
    (occurrence) => occurrence.date === dateKey,
  );
}

export function getNextClass(
  referenceDate: Date,
): ScheduleOccurrence | undefined {
  const currentAndNextWeek = [
    ...resolveWeekSchedule(referenceDate),
    ...resolveWeekSchedule(addKarachiDays(referenceDate, 7)),
  ];

  return currentAndNextWeek.find(
    (occurrence) =>
      occurrence.status !== "CANCELLED" &&
      occurrenceStart(occurrence).getTime() > referenceDate.getTime(),
  );
}

export function formatCountdown(target: Date, referenceDate: Date): string {
  return formatDistanceStrict(target, referenceDate, { addSuffix: true });
}
