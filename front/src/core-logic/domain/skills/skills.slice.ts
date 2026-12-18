import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { RomeCode, SkillDto } from "shared";

type SkillsState = {
  skills: SkillDto[];
  isLoading: boolean;
};

export const initialState: SkillsState = {
  skills: [],
  isLoading: false,
};

export const skillsSlice = createSlice({
  name: "skills",
  initialState,
  reducers: {
    fetchSkillsRequested: (
      state,
      _action: PayloadAction<{ romeCode: RomeCode }>,
    ) => {
      state.isLoading = true;
      state.skills = initialState.skills;
    },
    fetchSkillsSucceeded: (state, action: PayloadAction<SkillDto[]>) => {
      state.isLoading = false;
      state.skills = action.payload;
    },
    fetchSkillsFailed: (state) => {
      state.isLoading = false;
      state.skills = initialState.skills;
    },
  },
});
