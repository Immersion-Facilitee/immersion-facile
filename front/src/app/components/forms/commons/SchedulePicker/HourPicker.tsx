import Badge from "@codegouvfr/react-dsfr/Badge";
import Button from "@codegouvfr/react-dsfr/Button";
import Input from "@codegouvfr/react-dsfr/Input";
import {
  calculateDailyHours,
  domElementIds,
  periodsOverlap,
  type TimePeriodsDto,
} from "shared";
import { scheduleContent } from "src/app/contents/forms/convention/schedule.content";
import styles from "./SchedulePicker.styles";
import { duration, filledPeriods } from "./schedule";

const ids = domElementIds.conventionImmersion.conventionSection;
export const periodError = (periods: TimePeriodsDto): string | undefined => {
  const complete = filledPeriods(periods);
  if (complete.some(({ start, end }) => end === start))
    return scheduleContent.sameTimeError;
  if (
    complete.some((period, index) =>
      complete.slice(index + 1).some((other) => periodsOverlap(period, other)),
    )
  )
    return scheduleContent.overlapError;
};
export const HourPicker = ({
  periods,
  onChange,
  scope,
}: {
  periods: TimePeriodsDto;
  onChange: (periods: TimePeriodsDto) => void;
  scope: "usual" | "exception";
}): JSX.Element => {
  const error = periodError(periods);
  const hours = calculateDailyHours({
    date: "",
    timePeriods: filledPeriods(periods),
  });
  return (
    <div className={styles.panel}>
      <div className={styles.periods}>
        {periods.map((period, index) => (
          <fieldset
            className={styles.period}
            aria-label={`Horaires ${index + 1}`}
            key={ids.schedulePeriod({ scope, index, action: "group" })}
          >
            {(["start", "end"] satisfies ("start" | "end")[]).map((field) => (
              <Input
                key={field}
                label={
                  field === "start"
                    ? "Début"
                    : period.end && period.end < period.start
                      ? "Fin (J+1)"
                      : "Fin"
                }
                nativeInputProps={{
                  type: "time",
                  id: ids.schedulePeriod({ scope, index, action: field }),
                  value: period[field],
                  required: Boolean(
                    period[field === "start" ? "end" : "start"],
                  ),
                  onChange: (event) =>
                    onChange(
                      periods.map((item, i) =>
                        i === index
                          ? { ...item, [field]: event.target.value }
                          : item,
                      ),
                    ),
                }}
              />
            ))}
            <Button
              type="button"
              id={ids.schedulePeriod({ scope, index, action: "remove" })}
              priority="tertiary"
              iconId="fr-icon-delete-bin-line"
              title={`Supprimer les horaires ${index + 1}`}
              onClick={() => onChange(periods.filter((_, i) => i !== index))}
            />
          </fieldset>
        ))}
      </div>
      <div className={styles.row}>
        <Button
          id={
            scope === "usual"
              ? ids.addHoursButton
              : ids.scheduleException({ action: "add-hours" })
          }
          type="button"
          priority="tertiary no outline"
          size="small"
          iconId="fr-icon-add-line"
          onClick={() => onChange([...periods, { start: "", end: "" }])}
        >
          Ajouter d’autres horaires
        </Button>
        {hours > 0 && !error && (
          <Badge className="fr-ml-auto" severity="success" small noIcon>
            {duration(hours)} par jour
          </Badge>
        )}
      </div>
      {error && (
        <p role="alert" className="fr-error-text">
          {error}
        </p>
      )}
    </div>
  );
};
