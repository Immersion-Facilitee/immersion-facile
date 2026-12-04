import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { MacroCompetenceDto, RomeCode } from "shared";

type MacroCompetencesState = {
  macroCompetences: MacroCompetenceDto[];
  isLoading: boolean;
};

export const initialState: MacroCompetencesState = {
  macroCompetences: [],
  isLoading: false,
};

export const macroCompetencesSlice = createSlice({
  name: "macroCompetences",
  initialState,
  reducers: {
    fetchMacroCompetencesRequested: (
      state,
      _action: PayloadAction<{ romeCode: RomeCode }>,
    ) => {
      state.isLoading = true;
      state.macroCompetences = initialState.macroCompetences;
    },
    fetchMacroCompetencesSucceeded: (
      state,
      action: PayloadAction<MacroCompetenceDto[]>,
    ) => {
      state.isLoading = false;
      state.macroCompetences = action.payload;
    },
    fetchMacroCompetencesFailed: (state) => {
      state.isLoading = false;
      state.macroCompetences = initialState.macroCompetences;
    },
  },
});
