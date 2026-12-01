import { createSlice } from "@reduxjs/toolkit";
import type { AgencyDto } from "shared";
import type { PayloadActionWithFeedbackTopic } from "src/core-logic/domain/feedback/feedback.slice";

type UpdateAgencyState = {
  isLoading: boolean;
};

export const updateAgencyInitialState: UpdateAgencyState = {
  isLoading: false,
};

export const updateAgencySlice = createSlice({
  name: "updateAgency",
  initialState: updateAgencyInitialState,
  reducers: {
    updateAgencyRequested: (
      state,
      _action: PayloadActionWithFeedbackTopic<AgencyDto>,
    ) => {
      state.isLoading = true;
    },
    updateAgencySucceeded: (
      state,
      _action: PayloadActionWithFeedbackTopic<AgencyDto>,
    ) => {
      state.isLoading = false;
    },
    updateAgencyFailed: (
      state,
      _action: PayloadActionWithFeedbackTopic<{ errorMessage: string }>,
    ) => {
      state.isLoading = false;
    },
  },
});
