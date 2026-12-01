import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type {
  EmailNotification,
  NotificationsByKind,
  SmsNotification,
} from "shared";

type SentEmailsState = {
  isLoading: boolean;
  error: string | null;
  lastEmails: EmailNotification[];
  lastSms: SmsNotification[];
};

export const notificationsInitialState: SentEmailsState = {
  lastEmails: [],
  lastSms: [],
  isLoading: false,
  error: null,
};

export const notificationsSlice = createSlice({
  name: "notifications",
  initialState: notificationsInitialState,
  reducers: {
    getLastNotificationsRequested: (state) => {
      state.isLoading = true;
    },
    getLastNotificationsSucceeded: (
      state,
      action: PayloadAction<NotificationsByKind>,
    ) => {
      state.lastEmails = action.payload.emails;
      state.lastSms = action.payload.sms;
      state.error = null;
      state.isLoading = false;
    },
    getLastNotificationsFailed: (state, action: PayloadAction<string>) => {
      state.error = action.payload;
      state.isLoading = false;
    },
    clearNotificationsRequested: (state) => {
      state.lastEmails = [];
      state.lastSms = [];
      state.error = null;
      state.isLoading = false;
    },
  },
});
