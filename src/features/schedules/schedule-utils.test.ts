import {
  createScheduleExceptions,
  getNextClass,
  resolveWeekSchedule,
} from "./schedule-utils";

const saturday = new Date("2026-08-15T10:00:00+05:00");

describe("schedule exception resolution", () => {
  it("preserves the base record and resolves a room change for one date", () => {
    const databaseLecture = resolveWeekSchedule(saturday).find(
      (item) => item.id === "mon-db",
    );
    expect(databaseLecture?.room).toBe("Room 204");
    expect(databaseLecture?.effectiveRoom).toBe("Seminar Room B");
    expect(databaseLecture?.status).toBe("ROOM_CHANGED");
  });

  it("marks a cancelled class and adds an extra class", () => {
    const week = resolveWeekSchedule(saturday);
    expect(week.find((item) => item.id === "tue-cn")?.status).toBe("CANCELLED");
    expect(
      week.some(
        (item) =>
          item.status === "EXTRA_CLASS" &&
          item.courseId === "quality-assurance",
      ),
    ).toBe(true);
  });

  it("stores auditable exception metadata", () => {
    const exceptions = createScheduleExceptions(saturday);
    expect(exceptions).toHaveLength(3);
    expect(
      exceptions.every((item) => item.creator && item.createdAt && item.reason),
    ).toBe(true);
  });

  it("skips cancelled occurrences when choosing the next class", () => {
    const nextClass = getNextClass(new Date("2026-08-18T08:30:00+05:00"));
    expect(nextClass?.id).toBe("tue-daa");
  });
});
