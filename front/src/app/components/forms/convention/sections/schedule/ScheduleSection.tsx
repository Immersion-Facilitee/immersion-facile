import { fr } from "@codegouvfr/react-dsfr";
import { Alert } from "@codegouvfr/react-dsfr/Alert";
import { Input } from "@codegouvfr/react-dsfr/Input";
import { addDays, differenceInCalendarDays, differenceInDays } from "date-fns";
import { type FocusEvent, useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import {
  type ConventionReadDto,
  convertLocaleDateToUtcTimezoneDate,
  type DateIntervalDto,
  type InternshipKind,
  isStringDate,
  maximumCalendarDayByInternshipKind,
  toDateUTCString,
  type Weekday,
} from "shared";
import { formConventionFieldsLabels } from "src/app/contents/forms/convention/formConvention";
import { scheduleContent } from "src/app/contents/forms/convention/schedule.content";
import {
  getFormContents,
  makeFieldError,
} from "src/app/hooks/formContents.hooks";
import { SchedulePicker } from "../../../commons/SchedulePicker/SchedulePicker";

import {
  buildSchedule,
  calendarDates,
  readSchedule,
  type ScheduleDraft,
  weekday,
} from "../../../commons/SchedulePicker/schedule";
export const ScheduleSection = ({
  internshipKind,
  isConventionTemplate,
}: {
  internshipKind: InternshipKind;
  isConventionTemplate: boolean;
}) => {
  const { setValue, watch, register, formState } =
    useFormContext<
      Pick<ConventionReadDto, "dateStart" | "dateEnd" | "schedule">
    >();
  const values = watch();

  const { getFormFields } = getFormContents(
    formConventionFieldsLabels({ internshipKind, isConventionTemplate }),
  );

  const formContents = getFormFields();

  const computeDatePickerMaxDate = addDays(
    isStringDate(values.dateStart) ? new Date(values.dateStart) : new Date(),
    maximumCalendarDayByInternshipKind[internshipKind],
  ).toISOString();

  const [dateMax, setDateMax] = useState<string>(computeDatePickerMaxDate);

  const excludedDays: Weekday[] =
    internshipKind === "mini-stage-cci" ? ["dimanche"] : [];
  const interval = {
    start: new Date(values.dateStart),
    end: new Date(values.dateEnd),
  };
  const dates = calendarDates(interval, excludedDays);
  const [draft, setDraft] = useState(() =>
    readSchedule(values.schedule, dates),
  );
  const updateSchedule = (next: ScheduleDraft, nextDates = dates): void => {
    setDraft(next);
    setValue("schedule", buildSchedule(next, nextDates), {
      shouldValidate:
        formState.isSubmitted ||
        next.periods.some((period) => period.start && period.end),
      shouldDirty: true,
    });
  };

  const getFieldError = makeFieldError(formState);

  const shouldUpdateDateAndSchedule = (dateStart: Date, dateEnd: Date) =>
    differenceInCalendarDays(dateEnd, dateStart) <=
    maximumCalendarDayByInternshipKind[internshipKind];

  const [dateStartInputValue, setDateStartInputValue] = useState<string>(
    values.dateStart,
  );
  const [dateEndInputValue, setDateEndInputValue] = useState<string>(
    values.dateEnd,
  );

  const onDateInputBlur = (event: FocusEvent<HTMLInputElement>): void => {
    const inputValue = event.target.value;
    const inputName = event.target.name;
    if (
      inputValue ===
      (inputName === "dateStart" ? values.dateStart : values.dateEnd).slice(
        0,
        10,
      )
    )
      return;
    if (inputValue !== "" && isStringDate(inputValue)) {
      const newDates: DateIntervalDto = {
        start: new Date(values.dateStart),
        end: new Date(values.dateEnd),
      };
      const inputValueAsDate = new Date(inputValue);

      if (inputName === "dateStart") {
        newDates.start = inputValueAsDate;
        if (differenceInDays(newDates.end, newDates.start) <= 0)
          newDates.end = newDates.start;
      }

      if (inputName === "dateEnd") {
        newDates.end = inputValueAsDate;
        if (differenceInDays(newDates.end, newDates.start) <= 0)
          newDates.start = newDates.end;
      }

      if (!shouldUpdateDateAndSchedule(newDates.start, newDates.end)) {
        alert(
          `Attention, votre ${
            internshipKind === "immersion" ? "immersion" : "stage"
          } ne peut pas dépasser ${
            maximumCalendarDayByInternshipKind[internshipKind]
          } jours. Nous avons donc ajusté la date de fin.`,
        );
        newDates.end = addDays(
          newDates.start,
          maximumCalendarDayByInternshipKind[internshipKind],
        );
      }
      setDateMax(
        addDays(
          newDates.start,
          maximumCalendarDayByInternshipKind[internshipKind],
        ).toISOString(),
      );
      setValue("dateStart", newDates.start.toISOString());
      setValue("dateEnd", newDates.end.toISOString());
      const nextDates = calendarDates(newDates, excludedDays);
      const exceptions = Object.fromEntries(
        Object.entries(draft.exceptions).filter(([target]) =>
          nextDates.some((date) => date === target || weekday(date) === target),
        ),
      );
      updateSchedule({ ...draft, exceptions }, nextDates);
    }
  };

  useEffect(() => {
    setDateStartInputValue(
      toDateUTCString(
        convertLocaleDateToUtcTimezoneDate(new Date(values.dateStart)),
      ),
    );
    setDateEndInputValue(
      toDateUTCString(
        convertLocaleDateToUtcTimezoneDate(new Date(values.dateEnd)),
      ),
    );
    setDateMax(computeDatePickerMaxDate);
  }, [values.dateStart, values.dateEnd, computeDatePickerMaxDate]);

  return (
    <>
      {internshipKind === "mini-stage-cci" && (
        <>
          <Alert
            small
            severity="info"
            className={fr.cx("fr-mb-4w")}
            title="Période et durée de stage"
            description="La présente convention est signée pour la durée de la période d'observation en milieu professionnel, qui ne peut dépasser 5 jours et 7h max/jours sur une période de vacances scolaires fixée annuellement par le Ministère de l'éducation nationale. La durée de la présence hebdomadaire des jeunes en milieu professionnel ne peut excéder 30 heures pour les jeunes de moins de 15 ans et 35 heures pour les jeunes de 15 ans et plus, répartis sur 5 jours maximum. Plusieurs stages sont possibles pour un même jeune pendant l'année, sous réserve d'observer des métiers différents et de ne pas dépasser la moitié de chaque période de vacances scolaires."
          />

          <Alert
            title="Assurances"
            severity="info"
            className={fr.cx("fr-mb-4w")}
            description={
              <p>
                Afin de préparer au mieux les conditions de réalisation du
                stage,{" "}
                <strong>
                  les signataires de la convention s'engagent à avoir une
                  couverture d'assurance
                </strong>{" "}
                suffisante tant pour les dommages pouvant être occasionnés par
                le jeune que pour les risques auxquels il peut être exposé.
              </p>
            }
          />
        </>
      )}
      <h4 className={fr.cx("fr-mt-4w", "fr-mb-1v")}>{scheduleContent.title}</h4>
      <p className={fr.cx("fr-text--sm", "fr-mb-2w")}>
        {scheduleContent.introduction}
      </p>
      <div className={fr.cx("fr-grid-row", "fr-grid-row--gutters", "fr-mb-4w")}>
        <div className={fr.cx("fr-col-12", "fr-col-md-6")}>
          <Input
            label={formContents.dateStart.label}
            hintText={formContents.dateStart.hintText}
            nativeInputProps={{
              type: "date",
              name: register("dateStart").name,
              id: formContents.dateStart.id,
              value: dateStartInputValue,
              onChange: (event) => {
                const dateStart = event.target.value;
                if (dateStart !== "" && isStringDate(dateStart)) {
                  setDateStartInputValue(dateStart);
                }
              },
              onBlur: onDateInputBlur,
              min: toDateUTCString(new Date("2022-01-01")),
            }}
            {...getFieldError("dateStart")}
          />
        </div>
        <div className={fr.cx("fr-col-12", "fr-col-md-6")}>
          <Input
            label={formContents.dateEnd.label}
            hintText={formContents.dateEnd.hintText}
            nativeInputProps={{
              type: "date",
              name: register("dateEnd").name,
              id: formContents.dateEnd.id,
              value: dateEndInputValue,
              onChange: (event) => {
                const dateEnd = event.target.value;
                if (dateEnd !== "" && isStringDate(dateEnd)) {
                  setDateEndInputValue(dateEnd);
                }
              },
              onBlur: onDateInputBlur,
              max: toDateUTCString(new Date(dateMax)),
            }}
            {...getFieldError("dateEnd")}
          />
        </div>
      </div>
      <SchedulePicker
        draft={draft}
        dates={dates}
        interval={interval}
        schedule={values.schedule}
        error={
          formState.errors.schedule?.message ??
          formState.errors.schedule?.totalHours?.message ??
          formState.errors.schedule?.workedDays?.message
        }
        onChange={updateSchedule}
        cci={internshipKind === "mini-stage-cci"}
      />
    </>
  );
};
