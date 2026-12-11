import type { Flavor } from "../typeFlavors";
import type { RomeCode } from "./romeAndAppellation.dto";

export const ftSkillKinds = [
  "MACRO-SAVOIR-FAIRE",
  "MACRO-SAVOIR-ETRE-PROFESSIONNEL",
] as const;

export type FTSkillKind = (typeof ftSkillKinds)[number];

export type SkillCode = Flavor<string, "SkillCode">;
export type SkillLabel = Flavor<string, "SkillLabel">;

export type SkillDto = {
  code: SkillCode;
  label: SkillLabel;
  type: FTSkillKind;
};

export type GetSkillsOfRomeParams = {
  romeCode: RomeCode;
};
