import {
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
} from "../store/chatSlice";

export const chatActions = {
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
};

const bindActionsToDispatch = (store) =>
  Object.entries(chatActions).reduce((bound, [name, creator]) => {
    bound[name] = (payload) => store.dispatch(creator(payload));
    return bound;
  }, {});

const buildDispatchAction = (store) => (actionName, payload) => {
  const creator = chatActions[actionName];
  if (!creator) {
    console.warn(`[searchunify] Unknown action: ${actionName}`);
    return null;
  }
  return store.dispatch(creator(payload));
};

const buildSubscribe = (store) => (listener) => {
  if (typeof listener !== "function") return () => {};
  return store.subscribe(() => listener(store.getState()));
};

export const attachSearchunifyStore = (store) => {
  if (typeof window === "undefined") return () => {};

  const dispatchAction = buildDispatchAction(store);
  const subscribeToState = buildSubscribe(store);
  const boundActions = bindActionsToDispatch(store);

  const syncToWindow = () => {
    const snapshot = store.getState();
    const su = window.searchunify || {};
    su.state = snapshot;
    su.getState = () => store.getState();
    su.dispatch = store.dispatch;
    su.dispatchAction = dispatchAction;
    su.actions = boundActions;
    su.actionCreators = chatActions;
    su.subscribe = subscribeToState;
    window.searchunify = su;
  };

  syncToWindow();
  const unsubscribe = store.subscribe(syncToWindow);
  return unsubscribe;
};
