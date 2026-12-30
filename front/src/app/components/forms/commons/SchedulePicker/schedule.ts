import { addHours } from "date-fns";
import { equals } from "ramda";
import {
  calculateNumberOfWorkedDays,
  calculateTotalImmersionHoursFromComplexSchedule,
  type DateIntervalDto,
  frenchDayMapping,
  makeImmersionTimetable,
  type ScheduleDto,
  type TimePeriodsDto,
  type Weekday,
  type WeeklyImmersionTimetableDto,
  weekdays,
} from "shared";

export type ScheduleDraft = {
  days: Weekday[];
  periods: TimePeriodsDto;
  exceptions: Record<string, TimePeriodsDto>;
};
export const blankPeriods = (): TimePeriodsDto => [
  { start: "", end: "" },
  { start: "", end: "" },
];
export const weekday = (date: string): Weekday =>
  frenchDayMapping(new Date(date).toISOString()).frenchDayName;
export const calendarDates = (
  interval: DateIntervalDto,
  excluded: Weekday[],
): string[] =>
  makeImmersionTimetable([], interval)
    .flat()
    .map((day) => day.date.slice(0, 10))
    .filter(
      (date) =>
        date >= interval.start.toISOString().slice(0, 10) &&
        date <= interval.end.toISOString().slice(0, 10) &&
        !excluded.includes(weekday(date)),
    );
export const usualDays = weekdays.slice(0, 5);
export const filledPeriods = (periods: TimePeriodsDto): TimePeriodsDto =>
  periods.filter(({ start, end }) => start && end);
export const readSchedule = (
  schedule: ScheduleDto,
  dates: string[],
): ScheduleDraft => {
  const worked = schedule.complexSchedule.filter(
    (day) => day.timePeriods.length,
  );
  if (!worked.length)
    return { days: usualDays, periods: blankPeriods(), exceptions: {} };
  const periodsByDate = new Map(
    worked.map(({ date, timePeriods }) => [date.slice(0, 10), timePeriods]),
  );
  const groups: { periods: TimePeriodsDto; count: number }[] = [];
  for (const { timePeriods } of worked) {
    const group = groups.find((entry) => equals(entry.periods, timePeriods));
    if (group) group.count++;
    else groups.push({ periods: timePeriods, count: 1 });
  }
  const { periods } = groups.sort((a, b) => b.count - a.count)[0];
  const days = weekdays.filter((day) =>
    worked.some(
      (entry) =>
        weekday(entry.date) === day && equals(entry.timePeriods, periods),
    ),
  );
  const exceptions: ScheduleDraft["exceptions"] = {};
  for (const day of weekdays) {
    const occurrences = dates.filter((date) => weekday(date) === day);
    const entries = occurrences.map((date) => ({
      date,
      periods: periodsByDate.get(date) ?? [],
    }));
    const different = entries.filter(
      (entry) => !equals(entry.periods, days.includes(day) ? periods : []),
    );
    if (
      different.length > 1 &&
      different.length === entries.length &&
      different.every((entry) => equals(entry.periods, different[0].periods))
    )
      exceptions[day] = different[0].periods;
    else for (const entry of different) exceptions[entry.date] = entry.periods;
  }
  return { days, periods, exceptions };
};
export const buildSchedule = (
  draft: ScheduleDraft,
  dates: string[],
): ScheduleDto => {
  const usual = filledPeriods(draft.periods);
  const complexSchedule = dates
    .map((date) => {
      const day = weekday(date);
      return {
        date: new Date(date).toISOString(),
        timePeriods:
          draft.exceptions[date] ??
          draft.exceptions[day] ??
          (draft.days.includes(day) ? usual : []),
      };
    })
    .filter((day) => day.timePeriods.length);
  return {
    isSimple: !Object.keys(draft.exceptions).length,
    complexSchedule,
    workedDays: calculateNumberOfWorkedDays(complexSchedule),
    totalHours: complexSchedule.length
      ? calculateTotalImmersionHoursFromComplexSchedule(complexSchedule)
      : 0,
  };
};
export const duration = (hours: number): string => {
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`;
};
export const dayLabel = (day: string): string =>
  day[0].toUpperCase() + day.slice(1);
export const dateLabel = (date: string): string =>
  new Date(date).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
export const describePeriods = (
  periods: TimePeriodsDto,
  context: "recap" | "exception",
): string =>
  periods
    .map(
      ({ start, end }) =>
        `${start} – ${end}${context === "exception" && end < start ? " (J+1)" : ""}`,
    )
    .join(", ") || "Pas de présence";

export const scheduleWeeks = (
  schedule: ScheduleDto,
  interval: DateIntervalDto,
): WeeklyImmersionTimetableDto[] => {
  const lastDate = interval.end.toISOString().slice(0, 10);
  const endsNextDay = schedule.complexSchedule.some(
    ({ date, timePeriods }) =>
      date.startsWith(lastDate) &&
      timePeriods.some(({ start, end }) => end < start && end !== "00:00"),
  );
  const end = endsNextDay ? addHours(interval.end, 24) : interval.end;
  const firstDate = interval.start.toISOString().slice(0, 10);
  const finalDate = end.toISOString().slice(0, 10);
  return makeImmersionTimetable(schedule.complexSchedule, {
    start: interval.start,
    end,
  })
    .map((week) =>
      week.filter(
        ({ date }) =>
          date.slice(0, 10) >= firstDate && date.slice(0, 10) <= finalDate,
      ),
    )
    .filter((week) => week.length);
};
