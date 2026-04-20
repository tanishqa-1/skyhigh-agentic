/*
 * Client-side hooks that listen for site search submissions and forward the
 * query to the chatbot with the correct filter based on the Matillion docs URL.
 */

const DOCS_HOST = "docs.matillion.com";
const FILTER_KEYS = {
  metl: "metl",
  docs: "data-productivity-cloud",
};

const SEARCH_SELECTORS = [
  'form[role="search"] input',
  'input[type="search"]',
  'input[aria-label="Search"]',
  'input[name="search"]',
  'input[name="q"]',
  "#search-input",
  "#search-box",
  ".search-input",
  ".DocSearch-Input",
  "#docsearch-input",
];

const waitForDispatchCommand = (retries = 40, delay = 250) =>
  new Promise((resolve) => {
    let attempts = 0;
    const check = () => {
      const dispatchCommand = window.searchunify?.dispatchCommand;
      if (typeof dispatchCommand === "function") {
        return resolve(dispatchCommand);
      }
      attempts += 1;
      if (attempts >= retries) {
        return resolve(null);
      }
      setTimeout(check, delay);
    };
    check();
  });

const getFilterForLocation = () => {
  try {
    const { hostname, pathname } = window.location || {};
    if (pathname?.startsWith("/metl")) return FILTER_KEYS.metl;
    return FILTER_KEYS.docs;
  } catch {
    return null;
  }
};

const openChatAndSend = async (query) => {
  const trimmed = (query || "").trim();
  if (!trimmed) return;

  const filter = getFilterForLocation();
  if (!filter) return;

  const dispatchCommand = await waitForDispatchCommand();
  if (!dispatchCommand) return;

  dispatchCommand({ type: "openTheChatWindow" });
  dispatchCommand({
    type: "sendMessage",
    data: trimmed,
    filter,
  });
};

const attachListenersToInput = (input) => {
  if (!input || input.dataset.suChatListenerAttached === "true") return;
  input.dataset.suChatListenerAttached = "true";

  const handleSubmit = (event) => {
    const value = input.value;
    if (value?.trim()) {
      event.preventDefault();
      openChatAndSend(value);
    }
  };

  const handleKeydown = (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    // If the input is inside a form, let the submit handler take over.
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

const scanAndAttach = () => {
  SEARCH_SELECTORS.forEach((selector) => {
    document.querySelectorAll(selector).forEach(attachListenersToInput);
  });
};

export const initMatillionDocsChatListeners = () => {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.location?.hostname !== DOCS_HOST) return;

  const start = () => {
    scanAndAttach();
    const observer = new MutationObserver(scanAndAttach);
    observer.observe(document.body, { childList: true, subtree: true });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
};
