import type { Flavor } from "../typeFlavors";

export const macroCompetenceTypes = [
  "MACRO-SAVOIR-FAIRE",
  "MACRO-SAVOIR-ETRE-PROFESSIONNEL",
] as const;

export type MacroCompetenceType = (typeof macroCompetenceTypes)[number];

export type MacroCompetenceCode = Flavor<string, "MacroCompetenceCode">;
export type MacroCompetenceLabel = Flavor<string, "MacroCompetenceLabel">;

export type MacroCompetenceDto = {
  code: MacroCompetenceCode;
  label: MacroCompetenceLabel;
  type: MacroCompetenceType;
};
