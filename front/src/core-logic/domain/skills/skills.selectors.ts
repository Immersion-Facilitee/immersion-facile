import { createSelector } from "@reduxjs/toolkit";
import { createRootSelector } from "src/core-logic/storeConfig/store";

const skillsState = createRootSelector((state) => state.skills);

const isLoading = createSelector(skillsState, ({ isLoading }) => isLoading);

const hardSkills = createSelector(skillsState, ({ skills }) =>
  skills.filter(({ type }) => type === "MACRO-SAVOIR-FAIRE"),
);

const softSkills = createSelector(skillsState, ({ skills }) =>
  skills.filter(({ type }) => type === "MACRO-SAVOIR-ETRE-PROFESSIONNEL"),
);

export const skillsSelectors = {
  isLoading,
  hardSkills,
  softSkills,
};
