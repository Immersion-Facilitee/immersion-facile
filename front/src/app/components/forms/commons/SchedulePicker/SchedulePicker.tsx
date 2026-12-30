import Badge from "@codegouvfr/react-dsfr/Badge";
import Button from "@codegouvfr/react-dsfr/Button";
import Tag from "@codegouvfr/react-dsfr/Tag";
import { useState } from "react";
import {
  calculateWeeklyHours,
  type DateIntervalDto,
  domElementIds,
  makeImmersionTimetable,
  type ScheduleDto,
  weekdays,
} from "shared";
import { scheduleContent } from "src/app/contents/forms/convention/schedule.content";
import { HourPicker } from "./HourPicker";
import { ScheduleExceptions } from "./ScheduleExceptions";

import styles from "./SchedulePicker.styles";
import {
  dateLabel,
  dayLabel,
  describePeriods,
  duration,
  type ScheduleDraft,
  weekday,
} from "./schedule";

const ids = domElementIds.conventionImmersion.conventionSection;
export const SchedulePicker = ({
  draft,
  dates,
  interval,
  schedule,
  error,
  onChange,
  cci,
}: {
  draft: ScheduleDraft;
  dates: string[];
  interval: DateIntervalDto;
  schedule: ScheduleDto;
  error?: string;
  onChange: (draft: ScheduleDraft) => void;
  cci: boolean;
}): JSX.Element => {
  const [details, setDetails] = useState(false);
  const weeks = makeImmersionTimetable(schedule.complexSchedule, interval)
    .map((week) =>
      week.filter(
        ({ date }) =>
          date >= interval.start.toISOString() &&
          date <= interval.end.toISOString(),
      ),
    )
    .filter((week) => week.length);
  return (
    <div id={ids.schedule}>
      <h5 className="fr-mb-1v">{scheduleContent.days}</h5>
      <p className="fr-text--sm fr-hint-text fr-mb-2w">
        {scheduleContent.daysHint(cci)}
      </p>
      <div className={styles.row}>
        {weekdays.map((day) => {
          const selected = draft.days.includes(day);
          const available = dates.some((date) => weekday(date) === day);
          return (
            <Tag
              key={day}
              id={ids.scheduleDay({ day })}
              pressed={available && selected}
              nativeButtonProps={{ type: "button", disabled: !available }}
              onClick={() =>
                onChange({
                  ...draft,
                  days: selected
                    ? draft.days.filter((d) => d !== day)
                    : [...draft.days, day],
                })
              }
            >
              {dayLabel(day)}
            </Tag>
          );
        })}
      </div>
      <h5 className="fr-mt-6w fr-mb-1v">{scheduleContent.hours}</h5>
      <p className="fr-text--sm fr-hint-text fr-mb-2w">
        {scheduleContent.hoursHint}
      </p>
      <HourPicker
        periods={draft.periods}
        scope="usual"
        onChange={(periods) => onChange({ ...draft, periods })}
      />
      {error &&
        toArrayOfScheduleErrors(error).map((message) => (
          <p className="fr-error-text" key={message}>
            {message}
          </p>
        ))}
      <h5 className="fr-mt-5w fr-mb-1v">{scheduleContent.exceptions}</h5>
      <p className="fr-text--sm fr-hint-text fr-mb-0">
        {scheduleContent.exceptionsHint}
      </p>
      <ScheduleExceptions
        key={dates.join()}
        dates={dates}
        exceptions={draft.exceptions}
        onChange={(exceptions) => onChange({ ...draft, exceptions })}
      />
      <div className={`${styles.summary} fr-mt-5w`}>
        <h5 className="fr-mb-1w">{scheduleContent.recap}</h5>
        {!schedule.workedDays ? (
          <p className="fr-mb-0">{scheduleContent.emptyRecap}</p>
        ) : (
          <>
            {weeks.map((week, index) => (
              <div key={week[0].date}>
                <div className={styles.line}>
                  <span>
                    <strong>Semaine {index + 1}</strong> (du{" "}
                    {dateLabel(week[0].date)} au{" "}
                    {dateLabel(week[week.length - 1].date)})
                  </span>
                  <Totals
                    days={week.filter((day) => day.timePeriods?.length).length}
                    hours={calculateWeeklyHours(week)}
                  />
                </div>
                {details &&
                  week.map((day) => (
                    <div
                      key={day.date}
                      className={`${styles.line} fr-text--sm fr-mb-0`}
                    >
                      <span>{dayLabel(dateLabel(day.date))}</span>
                      {describePeriods(day.timePeriods ?? [])}
                    </div>
                  ))}
              </div>
            ))}
            <div className={styles.line}>
              <strong>{cci ? "Total du stage" : "Total de l’immersion"}</strong>
              <Totals days={schedule.workedDays} hours={schedule.totalHours} />
            </div>
            <Button
              type="button"
              className="fr-mt-1w"
              id={ids.scheduleDetails}
              priority="secondary"
              size="small"
              iconId="fr-icon-calendar-line"
              nativeButtonProps={{ "aria-expanded": details }}
              onClick={() => setDetails(!details)}
            >
              {details ? "Masquer" : "Voir"} le détail jour par jour
            </Button>
          </>
        )}
      </div>
    </div>
  );
};
const Totals = ({
  days,
  hours,
}: {
  days: number;
  hours: number;
}): JSX.Element => (
  <>
    <span>
      {days} jour{days > 1 ? "s" : ""}
    </span>
    <Badge severity="success" noIcon small>
      Durée : {duration(hours)}
    </Badge>
  </>
);
const toArrayOfScheduleErrors = (input: string): string[] => {
  try {
    const json = JSON.parse(input);
    return Array.isArray(json)
      ? json
      : Object.entries(json).map(([_key, value]) => `${value}`);
  } catch (_e) {
    return typeof input === "object"
      ? Object.entries(input).map(([_key, value]) => `${value}`)
      : [input];
  }
};
