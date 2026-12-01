import { type DateString, dateRegExp } from "shared";

export const ftconnectBeneficiaryBirthdateToIfBeneficiaryBirthdate = (
  birthdate: DateString,
): DateString => {
  const dateOnly = birthdate.split("T")[0];
  if (!dateOnly.match(dateRegExp)) throw new Error("Invalid date value");
  return dateOnly;
};
