import Badge from "@codegouvfr/react-dsfr/Badge";
import Button from "@codegouvfr/react-dsfr/Button";
import Input from "@codegouvfr/react-dsfr/Input";
import {
  calculateDailyHours,
  domElementIds,
  periodsOverlap,
  type TimePeriodDto,
  type TimePeriodsDto,
} from "shared";
import styles from "./SchedulePicker.styles";
import { duration, filledPeriods } from "./schedule";

export const periodError = (periods: TimePeriodsDto): string | undefined => {
  const complete = filledPeriods(periods);
  if (complete.some(({ start, end }) => end === start))
    return "Les heures de début et de fin doivent être différentes.";
  if (
    complete.some((period, index) =>
      complete.slice(index + 1).some((other) => periodsOverlap(period, other)),
    )
  )
    return "Les horaires se chevauchent.";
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
    <div className={`${styles.panel} fr-p-2w fr-mb-2w`}>
      <div className={`${styles.periods} fr-pb-3w fr-mb-2w`}>
        {periods.map((period, index) => (
          <fieldset
            className={`${styles.period} fr-m-0 fr-p-0`}
            aria-label={`Horaires ${index + 1}`}
            key={domElementIds.conventionImmersion.conventionSection.schedulePeriod(
              { scope, index, action: "group" },
            )}
          >
            {(["start", "end"] satisfies (keyof TimePeriodDto)[]).map(
              (field) => (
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
                    id: domElementIds.conventionImmersion.conventionSection.schedulePeriod(
                      { scope, index, action: field },
                    ),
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
              ),
            )}
            <Button
              type="button"
              id={domElementIds.conventionImmersion.conventionSection.schedulePeriod(
                { scope, index, action: "remove" },
              )}
              priority="tertiary"
              iconId="fr-icon-delete-bin-line"
              title={`Supprimer les horaires ${index + 1}`}
              onClick={() => onChange(periods.filter((_, i) => i !== index))}
            />
          </fieldset>
        ))}
      </div>
      <div className={`${styles.row} fr-grid-row fr-grid-row--middle`}>
        <Button
          id={
            scope === "usual"
              ? domElementIds.conventionImmersion.conventionSection
                  .addHoursButton
              : domElementIds.conventionImmersion.conventionSection.scheduleException(
                  { action: "add-hours" },
                )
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
