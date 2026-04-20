const FILTER_KEYS = {
  DPC: "data-productivity-cloud",
  METL: "metl",
};

const ACTIVE_TAB_SELECTOR = ".md-tabs__item--active";
const HERO_INPUT_SELECTOR = "#heroSearchInput";
const FAKE_SEARCH_SELECTOR = ".searchunify-fake-search-bar";
const SEARCH_SELECTORS = [HERO_INPUT_SELECTOR];

const getLocationFilterKey = () => {
  if (typeof window === "undefined" || !window.location) {
    return FILTER_KEYS.DPC;
  }

  const path = (window.location.pathname || "").toLowerCase();

  return path.startsWith("/metl") ? FILTER_KEYS.METL : FILTER_KEYS.DPC;
};

const setAggregationsFilter = (filterKey) => {
  if (!filterKey) {
    return null;
  }

  if (typeof window === "undefined") {
    return null;
  }

  const su = window.searchunify || {};
  window.searchunify = su;

  const aggregations = su.aggregations || {};
  const trimmed = filterKey.trim();

  su.aggregations = { ...aggregations, filter: trimmed };

  return trimmed;
};

const getStoredFilterKey = () => {
  const stored = window.searchunify?.aggregations?.filter;

  if (typeof stored === "string" && stored.trim()) {
    const trimmed = stored.trim();
    return trimmed;
  }

  return null;
};

const ensureAggregationFilter = () => {
  const locationFilter = getLocationFilterKey();

  console.log("Location Filter : ", locationFilter);

  if (!locationFilter) {
    return null;
  }

  const saved = setAggregationsFilter(locationFilter);
  return saved;
};

const getActiveFilterKey = () => {
  const locationFilter = getLocationFilterKey();

  if (locationFilter) {
    return setAggregationsFilter(locationFilter);
  }

  const storedFilter = getStoredFilterKey();

  if (storedFilter) {
    return setAggregationsFilter(storedFilter);
  }

  return null;
};

const waitForChatHandles = (retries = 60, delay = 250) =>
  new Promise((resolve) => {
    let attempts = 0;

    const check = () => {
      const su = window.searchunify;

      if (su?.dispatchCommand) {
        return resolve({
          dispatchCommand: su.dispatchCommand,
          dispatchAction: su.dispatchAction,
        });
      }
      attempts += 1;

      if (attempts >= retries) {
        return resolve(null);
      }
      setTimeout(check, delay);
    };

    check();
  });

const applySelectedFilter = (filterKey, handles) => {
  if (!filterKey || !handles?.dispatchAction) {
    return;
  }

  const availableFilters =
    window.searchunify?.state?.chat?.filters?.filters || {};

  const selected = availableFilters[filterKey] || [filterKey];

  handles.dispatchAction("setSelectedFilters", selected);
};

const openChatWindow = async (filterKey) => {
  const handles = await waitForChatHandles();

  if (!handles?.dispatchCommand) {
    return;
  }

  applySelectedFilter(filterKey, handles);

  handles.dispatchCommand({ type: "openTheChatWindow" });
};

const openChatAndSend = async (query) => {
  const trimmed = (query || "").trim();

  if (!trimmed) {
    return;
  }

  const filterKey = getActiveFilterKey();

  if (!filterKey) {
    return;
  }

  const handles = await waitForChatHandles();

  if (!handles?.dispatchCommand) {
    return;
  }

  applySelectedFilter(filterKey, handles);

  handles.dispatchCommand({ type: "openTheChatWindow" });

  handles.dispatchCommand({
    type: "sendMessage",
    data: trimmed,
    filter: filterKey,
  });
};

const attachListenersToInput = (input) => {
  if (!input || input.dataset.suChatListenerAttached === "true") {
    return;
  }

  input.dataset.suChatListenerAttached = "true";

  const handleSubmit = (event) => {
    const value = input.value || "";
    if (!value.trim()) {
      return;
    }
    if (event) event.preventDefault();
    openChatAndSend(value);
  };

  const handleKeydown = (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    if (input.form) return;

    event.preventDefault();
    openChatAndSend(input.value);
  };

  if (input.form) {
    input.form.addEventListener("submit", handleSubmit);
  } else {
    input.addEventListener("keydown", handleKeydown);
  }
};

const attachFakeSearchListener = (element) => {
  if (!element || element.dataset.suChatListenerAttached === "true") {
    return;
  }

  element.dataset.suChatListenerAttached = "true";

  element.addEventListener("click", () => {
    openChatWindow(getActiveFilterKey());
  });
};

const scanAndAttach = () => {
  SEARCH_SELECTORS.forEach((selector) => {
    document.querySelectorAll(selector).forEach((el) => {
      attachListenersToInput(el);
    });
  });

  document.querySelectorAll(FAKE_SEARCH_SELECTOR).forEach((el) => {
    attachFakeSearchListener(el);
  });
};

let started = false;

const start = () => {
  if (started) return;
  started = true;

  scanAndAttach();

  const observer = new MutationObserver(() => {
    scanAndAttach();
  });

  observer.observe(document.body, { childList: true, subtree: true });
};

const init = () => {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  ensureAggregationFilter();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
};

export const MatillionChatBehavior = {
  init,
  openChatAndSend,
  openChatWindow,
  getActiveFilterKey,
  attachListenersToInput,
};

export const attachMatillionBehavior = () => {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  if (!window.MatillionChatBehavior) {
    window.MatillionChatBehavior = MatillionChatBehavior;
  }

  const autoFlag = window.MATILLION_CHAT_BEHAVIOR_AUTOBOOT;
  const hostMatches =
    typeof window.location?.hostname === "string" &&
    window.location.hostname.toLowerCase().includes("docs.matillion.com");

  if (autoFlag === false) return;

  if (autoFlag === true || hostMatches) {
    MatillionChatBehavior.init();
  }
};
