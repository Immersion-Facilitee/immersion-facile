import { expectToEqual } from "shared";
import {
  buildSchedule,
  calendarDates,
  readSchedule,
  type ScheduleDraft,
  usualDays,
} from "./schedule";

const interval = { start: new Date("2027-01-04"), end: new Date("2027-01-17") };
const dates = calendarDates(interval, []);
const morning = [{ start: "09:00", end: "12:00" }];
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
