import { configureStore } from "@reduxjs/toolkit";
import chatReducer, { hydrateChat } from "./chatSlice";
import {
  clearExpiredSessionValues,
  getSessionValue,
  setSessionValue,
} from "../utilities/storage";

const CHAT_STATE_KEY = "su:chat-state";

export const store = configureStore({
  reducer: {
    chat: chatReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
  devTools: false,
});

let persistenceInitialized = false;

export const hydrateStoreFromSession = () => {
  if (typeof window === "undefined" || persistenceInitialized) return;
  persistenceInitialized = true;
  clearExpiredSessionValues();
  const stored = getSessionValue(CHAT_STATE_KEY);
  if (stored) {
    store.dispatch(hydrateChat(stored));
  }
  store.subscribe(() => {
    setSessionValue(CHAT_STATE_KEY, store.getState().chat);
  });
};

export const persistKey = CHAT_STATE_KEY;
