import Badge from "@codegouvfr/react-dsfr/Badge";
import Button from "@codegouvfr/react-dsfr/Button";
import Tag from "@codegouvfr/react-dsfr/Tag";
import { useState } from "react";
import {
  calculateWeeklyHours,
  type DateIntervalDto,
  domElementIds,
  type ScheduleDto,
  weekdays,
} from "shared";
import { HourPicker } from "./HourPicker";
import { ScheduleExceptions } from "./ScheduleExceptions";

import styles from "./SchedulePicker.styles";
import {
  dateLabel,
  dayLabel,
  describePeriods,
  duration,
  type ScheduleDraft,
  scheduleWeeks,
  weekday,
} from "./schedule";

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
  const weeks = scheduleWeeks(schedule, interval);
  return (
    <div id={domElementIds.conventionImmersion.conventionSection.schedule}>
      <h5 className="fr-mb-1v">Jours de présence</h5>
      <p className="fr-text--sm fr-hint-text fr-mb-2w">
        Les jours du lundi au vendredi compris dans la période sont
        sélectionnés. Ajoutez le samedi{cci ? "" : " ou le dimanche"} si la
        personne est présente, et désélectionnez les jours où elle est absente.
      </p>
      <div className={`${styles.row} fr-grid-row fr-grid-row--middle`}>
        {weekdays.map((day) => {
          const selected = draft.days.includes(day);
          const available = dates.some((date) => weekday(date) === day);
          return (
            <Tag
              key={day}
              id={domElementIds.conventionImmersion.conventionSection.scheduleDay(
                { day },
              )}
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
      <h5 className="fr-mt-6w fr-mb-1v">Horaires habituels</h5>
      <p className="fr-text--sm fr-hint-text fr-mb-2w">
        Les horaires changent chaque jour ? Indiquez ici ceux d’un des jours,
        puis ajoutez les autres dans « Exceptions ».
      </p>
      <p className="fr-text--sm fr-mb-2w">
        <span
          className="fr-icon-moon-line fr-icon--sm fr-mr-1w"
          aria-hidden="true"
        />
        Présence de nuit ? Saisissez l’heure de fin telle quelle, par exemple de
        22:00 à 04:00. Sélectionnez le jour de début et incluez le lendemain
        dans la période.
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
      <h5 className="fr-mt-5w fr-mb-1v">Exceptions</h5>
      <p className="fr-text--sm fr-hint-text fr-mb-0">
        Exemple : un vendredi plus court, un samedi en plus, chaque jour
        différent, etc.
      </p>
      <ScheduleExceptions
        key={dates.join()}
        dates={dates}
        exceptions={draft.exceptions}
        onChange={(exceptions) => onChange({ ...draft, exceptions })}
      />
      <div className={`${styles.summary} fr-p-3w fr-mt-5w`}>
        <h5 className="fr-mb-1w">Récapitulatif</h5>
        {!schedule.workedDays ? (
          <p className="fr-mb-0">
            Le récapitulatif s’affichera quand les dates et les horaires seront
            remplis.
          </p>
        ) : (
          <>
            {weeks.map((week, index) => (
              <div key={week[0].date}>
                <div
                  className={`${styles.line} fr-grid-row fr-grid-row--middle fr-py-1w`}
                >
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
                      className={`${styles.line} fr-grid-row fr-grid-row--middle fr-py-1w fr-text--sm fr-mb-0`}
                    >
                      <span>{dayLabel(dateLabel(day.date))}</span>
                      {describePeriods(day.timePeriods ?? [], "recap")}
                    </div>
                  ))}
              </div>
            ))}
            <div
              className={`${styles.line} fr-grid-row fr-grid-row--middle fr-py-1w`}
            >
              <strong>{cci ? "Total du stage" : "Total de l’immersion"}</strong>
              <Totals days={schedule.workedDays} hours={schedule.totalHours} />
            </div>
            <Button
              type="button"
              className="fr-mt-1w"
              id={
                domElementIds.conventionImmersion.conventionSection
                  .scheduleDetails
              }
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
