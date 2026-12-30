export const scheduleContent = {
  title: "Période et horaires de présence",
  introduction: "Indiquez quand la personne sera présente dans l’entreprise.",
  days: "Jours de présence",
  daysHint: (cci: boolean): string =>
    `Les jours du lundi au vendredi compris dans la période sont sélectionnés. Ajoutez le samedi${cci ? "" : " ou le dimanche"} si la personne est présente, et désélectionnez les jours où elle est absente.`,
  hours: "Horaires habituels",
  hoursHint:
    "Les horaires changent chaque jour ? Indiquez ici ceux d’un des jours, puis ajoutez les autres dans « Exceptions ».",
  exceptions: "Exceptions",
  exceptionsHint:
    "Exemple : un vendredi plus court, un samedi en plus, chaque jour différent, etc.",
  recap: "Récapitulatif",
  emptyRecap:
    "Le récapitulatif s’affichera quand les dates et les horaires seront remplis.",
  overnightHint:
    "Présence de nuit ? Saisissez l’heure de fin telle quelle, par exemple de 22:00 à 04:00. Sélectionnez le jour de début et incluez le lendemain dans la période.",
  sameTimeError: "Les heures de début et de fin doivent être différentes.",
  overlapError: "Les horaires se chevauchent.",
  invalidDate: "Sélectionnez une date autorisée dans la période.",
  duplicate: "Une exception existe déjà pour ce jour.",
};
