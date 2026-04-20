import { createSelector, createSlice, nanoid } from "@reduxjs/toolkit";
import { deriveFilterKey } from "../utilities/chat";

const initialState = {
  open: false,
  messages: [],
  messagesByFilter: {},
  filters: {
    filtersEnabled: false,
    filters: null,
  },
  selectedFilters: [],
  suggestions: [],
  loadingSuggestions: false,
  sending: false,
  thinking: false,
  conversationId: null,
  isSearchMode: false,
};

const getFilterKey = (filters = []) => deriveFilterKey(filters);

export const chatSlice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    hydrateChat(state, action) {
      return {
        ...state,
        ...action.payload,
      };
    },
    setOpen(state, action) {
      state.open = action.payload;
    },
    setFilters(state, action) {
      state.filters = action.payload || initialState.filters;
    },
    setSelectedFilters(state, action) {
      state.selectedFilters = action.payload || [];
    },
    setSuggestions(state, action) {
      state.suggestions = action.payload || [];
    },
    setLoadingSuggestions(state, action) {
      state.loadingSuggestions = action.payload;
    },
    setSending(state, action) {
      state.sending = action.payload;
    },
    setThinking(state, action) {
      state.thinking = action.payload;
    },
    setConversationId(state, action) {
      state.conversationId = action.payload || null;
    },
    setIsSearchMode(state, action) {
      state.isSearchMode = action.payload;
    },
    setMessages(state, action) {
      state.messages = action.payload || [];
    },
    setMessagesByFilter(state, action) {
      state.messagesByFilter = action.payload || {};
    },
    addMessage(state, action) {
      const { filterKey, message } = action.payload;
      const normalized = {
        id: message.id || message.messageId || nanoid(),
        createdAt: message.createdAt || Date.now(),
        ...message,
      };
      state.messages.push(normalized);
      if (!state.messagesByFilter[filterKey]) {
        state.messagesByFilter[filterKey] = [];
      }
      state.messagesByFilter[filterKey].push(normalized);
    },
    updateMessage(state, action) {
      const { messageId, patch } = action.payload;
      const applyPatch = (message) => {
        if (!message) return false;
        if (message.id === messageId || message.messageId === messageId) {
          Object.assign(message, patch);
          return true;
        }
        return false;
      };

      state.messages.forEach((msg) => {
        applyPatch(msg);
      });

      Object.values(state.messagesByFilter || {}).forEach((list) => {
        list?.forEach((msg) => {
          applyPatch(msg);
        });
      });
    },
    resetChatState() {
      return { ...initialState };
    },
  },
});

export const {
  hydrateChat,
  setOpen,
  setFilters,
  setSelectedFilters,
  setSuggestions,
  setLoadingSuggestions,
  setSending,
  setThinking,
  setConversationId,
  setMessages,
  setMessagesByFilter,
  addMessage,
  updateMessage,
  resetChatState,
  setIsSearchMode,
} = chatSlice.actions;

export const selectChatState = (state) => state.chat;

export const selectCurrentFilterKey = createSelector(
  (state) => state.chat.selectedFilters,
  (filters) => getFilterKey(filters),
);

export const selectMessages = (state) => state.chat.messages;

export const selectFilters = (state) => state.chat.filters;

export const selectSuggestions = createSelector(
  (state) => state.chat.suggestions,
  (state) => state.chat.loadingSuggestions,
  (suggestions, loading) => ({ suggestions, loading }),
);

export const selectChatStatus = createSelector(
  (state) => state.chat.sending,
  (state) => state.chat.thinking,
  (sending, thinking) => ({ sending, thinking }),
);

export const selectMessagesByFilter = (state) => state.chat.messagesByFilter;

export { getFilterKey };

export default chatSlice.reducer;
