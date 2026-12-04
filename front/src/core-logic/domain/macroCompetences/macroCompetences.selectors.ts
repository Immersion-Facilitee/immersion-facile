import { createSelector } from "@reduxjs/toolkit";
import { createRootSelector } from "src/core-logic/storeConfig/store";

const macroCompetencesState = createRootSelector(
  (state) => state.macroCompetences,
);

const isLoading = createSelector(
  macroCompetencesState,
  ({ isLoading }) => isLoading,
);

const hardSkills = createSelector(
  macroCompetencesState,
  ({ macroCompetences }) =>
    macroCompetences.filter(({ type }) => type === "MACRO-SAVOIR-FAIRE"),
);

const softSkills = createSelector(
  macroCompetencesState,
  ({ macroCompetences }) =>
    macroCompetences.filter(
      ({ type }) => type === "MACRO-SAVOIR-ETRE-PROFESSIONNEL",
    ),
);

export const macroCompetencesSelectors = {
  isLoading,
  hardSkills,
  softSkills,
};
