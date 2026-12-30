import {
  calculateWeeklyHours,
  type DateIntervalDto,
  expectToEqual,
  type TimePeriodDto,
} from "shared";
import {
  buildSchedule,
  calendarDates,
  readSchedule,
  type ScheduleDraft,
  scheduleWeeks,
  usualDays,
} from "./schedule";

const interval: DateIntervalDto = {
  start: new Date("2027-01-04"),
  end: new Date("2027-01-17"),
};
const dates = calendarDates(interval, []);
const morning: TimePeriodDto[] = [{ start: "09:00", end: "12:00" }];
const draft: ScheduleDraft = {
  days: usualDays,
  periods: [...morning, { start: "", end: "" }],
  exceptions: {},
};
describe("Schedule picker", () => {
  it("applies usual hours only on weekdays and ignores blank slots", () => {
    const schedule = buildSchedule(draft, dates);
    expectToEqual(schedule.workedDays, 10);
    expectToEqual(schedule.totalHours, 30);
    expectToEqual(schedule.complexSchedule[0], {
      date: interval.start.toISOString(),
      timePeriods: morning,
    });
  });
  it("prioritizes a specific absence over a weekly exception and allows an extra Saturday", () => {
    const schedule = buildSchedule(
      {
        ...draft,
        exceptions: {
          vendredi: [{ start: "10:00", end: "11:30" }],
          "2027-01-15": [],
          "2027-01-09": morning,
        },
      },
      dates,
    );
    expectToEqual(schedule.totalHours, 28.5);
    expectToEqual(schedule.workedDays, 10);
    expectToEqual(schedule.isSimple, false);
    expectToEqual(
      buildSchedule(readSchedule(schedule, dates), dates),
      schedule,
    );
  });
  it("restores recurring hours and leaves days outside a partial week unavailable", () => {
    const schedule = buildSchedule(
      {
        ...draft,
        exceptions: { vendredi: [{ start: "09:00", end: "11:30" }] },
      },
      dates,
    );
    expectToEqual(readSchedule(schedule, dates).exceptions, {
      vendredi: [{ start: "09:00", end: "11:30" }],
    });
    expectToEqual(
      calendarDates(
        { start: new Date("2027-01-09"), end: new Date("2027-01-10") },
        ["dimanche"],
      ),
      ["2027-01-09"],
    );
  });
  it("keeps an empty schedule when all days are deselected", () => {
    expectToEqual(buildSchedule({ ...draft, days: [] }, dates), {
      isSimple: true,
      workedDays: 0,
      totalHours: 0,
      complexSchedule: [],
    });
  });
});

it("round-trips overnight hours and a shorter night exception", () => {
  const schedule = buildSchedule(
    {
      days: ["lundi"],
      periods: [{ start: "22:00", end: "04:00" }],
      exceptions: { "2027-01-11": [{ start: "23:00", end: "02:30" }] },
    },
    dates,
  );
  expectToEqual(schedule.totalHours, 9.5);
  expectToEqual(schedule.workedDays, 4);
  expectToEqual(buildSchedule(readSchedule(schedule, dates), dates), schedule);
});

describe("Weekly recap", () => {
  it("includes the final Friday morning in the same week across New Year", () => {
    const interval: DateIntervalDto = {
      start: new Date("2026-12-30"),
      end: new Date("2026-12-31"),
    };
    const schedule = buildSchedule(
      {
        ...draft,
        periods: [
          { start: "08:00", end: "12:00" },
          { start: "13:00", end: "04:00" },
        ],
      },
      calendarDates(interval, []),
    );
    const weeks = scheduleWeeks(schedule, interval);
    expectToEqual(weeks.map(calculateWeeklyHours), [38]);
    expectToEqual(weeks[0].filter((day) => day.timePeriods?.length).length, 3);
    expectToEqual(weeks[0][2], {
      date: "2027-01-01T00:00:00.000Z",
      timePeriods: [{ start: "00:00", end: "04:00" }],
    });
  });
  it("includes Monday in a new week only if the shift continues past midnight", () => {
    const sunday = new Date("2027-01-10");
    const interval: DateIntervalDto = { start: sunday, end: sunday };
    const dates = calendarDates(interval, []);
    const night = buildSchedule(
      {
        days: ["dimanche"],
        periods: [{ start: "22:00", end: "04:00" }],
        exceptions: {},
      },
      dates,
    );
    expectToEqual(
      scheduleWeeks(night, interval).map(calculateWeeklyHours),
      [2, 4],
    );
    const midnight = buildSchedule(
      {
        days: ["dimanche"],
        periods: [{ start: "22:00", end: "00:00" }],
        exceptions: {},
      },
      dates,
    );
    expectToEqual(
      scheduleWeeks(midnight, interval).map(calculateWeeklyHours),
      [2],
    );
  });
});
