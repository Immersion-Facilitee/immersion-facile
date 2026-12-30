import Button from "@codegouvfr/react-dsfr/Button";
import Input from "@codegouvfr/react-dsfr/Input";
import RadioButtons from "@codegouvfr/react-dsfr/RadioButtons";
import Select from "@codegouvfr/react-dsfr/Select";
import { useState } from "react";
import { domElementIds, type TimePeriodsDto, weekdays } from "shared";
import { HourPicker, periodError } from "./HourPicker";
import styles from "./SchedulePicker.styles";
import {
  blankPeriods,
  dateLabel,
  dayLabel,
  describePeriods,
  filledPeriods,
  type ScheduleDraft,
  weekday,
} from "./schedule";

type ScheduleExceptionEditor = {
  original?: string;
  weekly?: boolean;
  target: string;
  absent?: boolean;
  periods: TimePeriodsDto;
};
const emptyEditor: ScheduleExceptionEditor = {
  target: "",
  periods: blankPeriods,
};
const label = (target: string): string =>
  target.includes("-") ? dayLabel(dateLabel(target)) : `Tous les ${target}s`;
export const ScheduleExceptions = ({
  dates,
  exceptions,
  onChange,
}: {
  dates: string[];
  exceptions: ScheduleDraft["exceptions"];
  onChange: (exceptions: ScheduleDraft["exceptions"]) => void;
}): JSX.Element => {
  const [editor, setEditor] = useState<ScheduleExceptionEditor>();
  const days = weekdays.filter((day) =>
    dates.some((date) => weekday(date) === day),
  );
  const without = (target?: string): ScheduleDraft["exceptions"] =>
    Object.fromEntries(
      Object.entries(exceptions).filter(([key]) => key !== target),
    );
  const validTarget =
    editor &&
    (editor.weekly
      ? days.some((day) => day === editor.target)
      : dates.includes(editor.target));
  const duplicate =
    editor && editor.target !== editor.original && exceptions[editor.target];
  const validPeriods =
    editor &&
    filledPeriods(editor.periods).length > 0 &&
    !periodError(editor.periods) &&
    editor.periods.every(({ start, end }) => Boolean(start) === Boolean(end));
  return (
    <>
      {Object.entries(exceptions).map(([target, periods]) => (
        <div
          key={target}
          className={`${styles.line} fr-grid-row fr-grid-row--middle fr-py-1w`}
        >
          <span>
            <strong>{label(target)}</strong> ·{" "}
            {describePeriods(periods, "exception")}
          </span>
          <Button
            type="button"
            priority="tertiary"
            iconId="fr-icon-edit-line"
            title={`Modifier l’exception – ${label(target)}`}
            id={domElementIds.conventionImmersion.conventionSection.scheduleException(
              { action: `edit-${target}` },
            )}
            disabled={!!editor}
            onClick={() =>
              setEditor({
                original: target,
                weekly: !target.includes("-"),
                target,
                absent: !periods.length,
                periods: periods.length ? periods : blankPeriods,
              })
            }
          />
          <Button
            type="button"
            priority="tertiary"
            iconId="fr-icon-delete-bin-line"
            title={`Supprimer l’exception – ${label(target)}`}
            id={domElementIds.conventionImmersion.conventionSection.scheduleException(
              { action: `delete-${target}` },
            )}
            disabled={!!editor}
            onClick={() => onChange(without(target))}
          />
        </div>
      ))}
      {!editor ? (
        <Button
          className="fr-mt-2w"
          type="button"
          id={domElementIds.conventionImmersion.conventionSection.scheduleException(
            { action: "add" },
          )}
          priority="secondary"
          iconId="fr-icon-add-line"
          disabled={!dates.length}
          onClick={() => setEditor(emptyEditor)}
        >
          Ajouter une exception
        </Button>
      ) : (
        <div className={`${styles.panel} fr-p-2w fr-mb-2w`}>
          <h5 className="fr-h6">
            {editor.original ? "Modifier l’exception" : "Nouvelle exception"}
          </h5>
          <RadioButtons
            legend="Elle concerne"
            id={domElementIds.conventionImmersion.conventionSection.scheduleException(
              { action: "scope" },
            )}
            options={[false, true].map((weekly) => ({
              label: weekly
                ? "Le même jour chaque semaine"
                : "Une date précise",
              nativeInputProps: {
                checked: editor.weekly === weekly,
                onChange: () => setEditor({ ...editor, weekly, target: "" }),
              },
            }))}
          />
          {editor.weekly === true && (
            <Select
              label="Sélectionnez le jour de la semaine"
              nativeSelectProps={{
                id: domElementIds.conventionImmersion.conventionSection.scheduleException(
                  { action: "day" },
                ),
                value: editor.target,
                onChange: (event) =>
                  setEditor({ ...editor, target: event.target.value }),
              }}
            >
              <option value="">Sélectionnez un jour</option>
              {days.map((day) => (
                <option key={day} value={day}>
                  {dayLabel(day)}
                </option>
              ))}
            </Select>
          )}
          {editor.weekly === false && (
            <Input
              label="Date"
              hintText={`Entre le ${dateLabel(dates[0])} et le ${dateLabel(dates[dates.length - 1])}`}
              nativeInputProps={{
                id: domElementIds.conventionImmersion.conventionSection.scheduleException(
                  { action: "date" },
                ),
                type: "date",
                min: dates[0],
                max: dates.at(-1),
                value: editor.target,
                onChange: (event) =>
                  setEditor({ ...editor, target: event.target.value }),
              }}
            />
          )}
          {editor.target && !validTarget && (
            <p className="fr-error-text">
              Sélectionnez une date autorisée dans la période.
            </p>
          )}
          {duplicate && (
            <p className="fr-error-text">
              Une exception existe déjà pour ce jour.
            </p>
          )}
          {validTarget && !duplicate && (
            <>
              <RadioButtons
                id={domElementIds.conventionImmersion.conventionSection.scheduleException(
                  { action: "presence" },
                )}
                legend="Ce jour-là"
                options={[false, true].map((absent) => ({
                  label: absent
                    ? "Pas de présence"
                    : "Les horaires sont différents",
                  nativeInputProps: {
                    checked: editor.absent === absent,
                    onChange: () => setEditor({ ...editor, absent }),
                  },
                }))}
              />
              {editor.absent === false && (
                <HourPicker
                  periods={editor.periods}
                  scope="exception"
                  onChange={(periods) => setEditor({ ...editor, periods })}
                />
              )}
            </>
          )}
          <div className={`${styles.row} fr-grid-row fr-grid-row--middle`}>
            <Button
              type="button"
              priority="secondary"
              id={domElementIds.conventionImmersion.conventionSection.scheduleException(
                { action: "cancel" },
              )}
              onClick={() => setEditor(undefined)}
            >
              Annuler
            </Button>
            <Button
              type="button"
              id={domElementIds.conventionImmersion.conventionSection.scheduleException(
                { action: "save" },
              )}
              disabled={
                !validTarget ||
                !!duplicate ||
                editor.absent === undefined ||
                (!editor.absent && !validPeriods)
              }
              onClick={() => {
                onChange({
                  ...without(editor.original),
                  [editor.target]: editor.absent
                    ? []
                    : filledPeriods(editor.periods),
                });
                setEditor(undefined);
              }}
            >
              {editor.original ? "Enregistrer" : "Ajouter l’exception"}
            </Button>
          </div>
        </div>
      )}
    </>
  );
};
