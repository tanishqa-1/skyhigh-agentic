export const DEFAULT_CONFIG = {
  brand: {
    name: "Qualys TruRisk Assistant",
    logoUrl: "https://ik.imagekit.io/qualys/image/logo/qualys-shield.svg",
    assistantAvatarUrl:
      "https://ik.imagekit.io/qualys/image/logo/qualys-shield.svg",
    userAvatarUrl: null,
    fullLogoUrl: "https://ik.imagekit.io/qualys/image/logo/qualys-shield.svg",
    useOnlyLogoInHeader: false,
    companyName: "Qualys",
    showFloatingButton: true,
    tagline: "",
  },
  theme: {
    primaryColor: "#ED2E26",
    primaryForeground: "#FFFFFF",
    secondaryColor: "#0A4882",
    secondaryForeground: "#FFFFFF",
    backgroundColor: "#F3F5F8",
    foregroundColor: "#21252C",
    mutedColor: "#F6FAFF",
    mutedForeground: "#6A778B",
    borderColor: "#C1D7EC",
    inputBorderColor: "#C1D7EC",
    ringColor: "#2E8BE0",
    destructiveColor: "#D8160D",
    destructiveForeground: "#FFFFFF",
    successColor: "#1DD9FF",
    warningColor: "#F6A429",
    infoColor: "#228CEF",
    headerBackgroundColor:
      "linear-gradient(90deg,#3150B1 0%,#0C297E 32%,#0F3088 73%,#0A277D 100%)",
    headerTextColor: "#727272",
    headerBorderColor: "#0A4882",
    userBubbleColor: "#ED2E26",
    userBubbleTextColor: "#FFFFFF",
    assistantBubbleColor: "#FFFFFF",
    assistantBubbleTextColor: "#21252C",
    sendButtonColor: "#ED2E26",
    sendButtonHoverColor: "#B7181A",
    sendButtonTextColor: "#FFFFFF",
    connectedColor: "#1DD9FF",
    connectingColor: "#F6A429",
    disconnectedColor: "#ED2E26",
    offlineColor: "#6A778B",
    fontFamily: '"Gotham", "Helvetica Neue", Arial, sans-serif',
    fontSize: "13px",
    fontWeight: "400",
    lineHeight: "1.5",
    borderRadius: "0.75rem",
    chatBubbleRadius: "1.25rem",
    buttonRadius: "9999px",
    inputRadius: "0.75rem",
    modalRadius: "1rem",
    modalShadow: "0 30px 60px -30px rgba(9, 41, 78, 0.45)",
    buttonShadow: "0 12px 24px -12px rgba(237, 46, 38, 0.55)",
    chatBubbleShadow: "0 10px 25px rgba(22, 33, 54, 0.08)",
    enableAnimations: true,
    animationDuration: "220ms",
    cssVars: {
      "--matillion-green": "rgb(0, 46, 43)",
      "--docs-bg": "black",
      // "--foreground-color-opposite": "black",
      "--header-text-filter": "red",
      "--header-text-background": "white",
      "--user-bubble-text": "white",
    },
  },
  layout: {
    modalWidth: "75vw",
    modalHeight: "80vh",
    modalMaxWidth: "1400px",
    modalMaxHeight: "1400px",
    modalMinWidth: "320px",
    modalMinHeight: "420px",
    messagesMaxHeight: "none",
    messageSpacing: "4px",
    messagePadding: "8px 10px",
    inputMinHeight: "44px",
    inputMaxHeight: "140px",
    inputPadding: "12px 16px",
    headerHeight: "60px",
    headerPadding: "12px 16px",
    floatingButtonSize: "56px",
    floatingButtonPosition: "bottom-right",
    floatingButtonOffset: "18px",
    mobileBreakpoint: "768px",
    tabletBreakpoint: "1024px",
  },
  behavior: {
    initialOpen: false,
    position: "bottom-right",
    enableSuggestions: true,
    storageKey: "qualys-trurisk-chat-data",
    placeholder:
      "Ask about Qualys Enterprise TruRisk, ETM Identity, or remediation best practices…",
    suggestions: [
      "Summarize the Enterprise TruRisk Platform outcomes",
      "How does Qualys ETM Identity close attack paths?",
      "Show steps to automate patching with Qualys Cloud Agents",
      "What dashboards highlight TruLens intelligence for my sector?",
      "Recommend a remediation workflow for critical vulnerabilities",
    ],
    enableFileUpload: true,
    maxFiles: 1,
    maxFileSizeMb: 5,
    showFeedback: true,
    autoFocus: true,
    closeOnOutsideClick: true,
    showTypingIndicator: true,
    enableMarkdown: true,
    enableCodeHighlighting: true,
    showTimestamps: true,
    timestampFormat: "MMM D, YYYY · HH:mm",
    showAvatars: true,
    showUserAvatar: false,
    showAssistantAvatar: true,
    smoothScroll: true,
    enableSounds: true,
    messageSoundUrl: null,
    notificationSoundUrl: null,
  },
  text: {
    sendButtonText: "Send",
    clearChatText: "Clear chat",
    closeChatText: "Close",
    suggestionsLabel: "Qualys customers ask",
    connectedText: "Connected to Qualys TruRisk Assistant",
    connectingText: "Connecting...",
    disconnectedText: "Disconnected",
    offlineText: "Offline mode",
    reconnectingText: "Reconnecting…",
    inputPlaceholder: "Type your Qualys question or paste a snippet…",
    fileUploadHint: "Drag & drop files or click to upload",
    imageUploadHint: "Upload images",
    connectionErrorText: "Connection failed",
    uploadErrorText: "Upload failed",
    fileSizeErrorText: "File too large",
    fileTypeErrorText: "File type not supported",
    chatWindowLabel: "Qualys TruRisk assistant chat window",
    messageInputLabel: "Qualys message input",
    sendButtonLabel: "Send message",
    fileUploadLabel: "Upload file",
    clearChatLabel: "Clear conversation",
    closeChatLabel: "Close chat",
    thumbsUpLabel: "Good",
    thumbsDownLabel: "Bad",
    copyLabel: "Copy Response",
    regenerateLabel: "Regenerate",
    feedbackThankYou: "Thanks — your feedback helps improve the docs.",
    welcomeMessage:
      "Hi, I'm the Qualys TruRisk Assistant. Ready to help you measure, communicate, or eliminate cyber risk.",
    welcomeMessageDelay: 0,
  },
  endpoints: {
    apiUrl: "https://q425pocsu.searchunify.ai",
    uid: "7a32c0be-3a42-447b-a0c0-47c91d27d9b9",
    wsUrl:
      "wss://q425pocsu.searchunify.ai/su-agent-suite/tex/ws?uid=7a32c0be-3a42-447b-a0c0-47c91d27d9b9&token=",
    useWebSocket: true,
    messageFormat: {
      type: "default",
    },
    scripts: [],
    uploadUrl: null,
    feedbackUrl:
      "https://q425pocsu.searchunify.ai/su-agent-suite/tex/api/analytics/save-analytics",
    headers: {},
    connectionTimeout: 10000,
    messageTimeout: 30000,
    uploadTimeout: 60000,
  },
  analytics: {
    enabled: true,
    url: "https://q425pocsu.searchunify.ai/su-agent-suite/tex/api/analytics/save-analytics",
    analyticsId: "7a32c0be-3a42-447b-a0c0-47c91d27d9b9",
    uid: "7a32c0be-3a42-447b-a0c0-47c91d27d9b9",
    entity: "conversation",
    eventName: "message_feedback",
  },
  reconnect: {
    maxRetries: 3,
    initialDelayMs: 500,
    maxDelayMs: 8000,
    backoffMultiplier: 2,
  },
  accessibility: {
    enableKeyboardNavigation: true,
    enableScreenReader: true,
    highContrastMode: false,
    reducedMotion: false,
    focusVisible: true,
    q3Support: false,
    filtersEnable: true,
    filters: {
      type: "Products_category_flat",
      filter: [
        "Release Notes",
        "Search",
        "Cloud Agent",
        "Blog",
        "Patch Management",
        "Documentation",
        "Container Security",
        "CyberSecurity Asset Management",
        "File Integrity Monitoring",
        "Custom Assessment and Remediation",
      ],
    },
    privacy: {
      enableLocalStorage: false,
      enableSessionStorage: false,
      enableCookies: false,
      dataRetentionDays: 0,
      anonymizeData: false,
    },
    isOffline: false,
    local: false,
  },
};

const CHATBOT_SCRIPT_NAME_PATTERN =
  /searchunify-chatbot(?:-[A-Za-z0-9_-]+)?\.js(?:\?.*)?$/;

const trimTrailingSlash = (value = "") => String(value).replace(/\/+$/, "");

const deriveWsUrlFromApi = ({ apiUrl, uid, token = "" }) => {
  const baseApi = trimTrailingSlash(apiUrl);
  if (!baseApi || !uid) {
    return "";
  }

  const apiWithSuite = baseApi.includes("/su-agent-suite")
    ? baseApi
    : `${baseApi}/su-agent-suite`;

  const wsBase = apiWithSuite.startsWith("https://")
    ? apiWithSuite.replace(/^https:\/\//, "wss://")
    : apiWithSuite.replace(/^http:\/\//, "ws://");

  const params = new URLSearchParams({ uid });
  if (token) {
    params.set("token", token);
  }

  return `${wsBase}/tex/ws?${params.toString()}`;
};

const normalizeRuntimeConfig = (runtimeConfig = {}) => {
  const merged = deepMerge(DEFAULT_CONFIG, runtimeConfig);
  const mergedEndpoints = merged?.endpoints || {};

  const runtimeApiUrl = trimTrailingSlash(runtimeConfig?.endpoints?.apiUrl || "");
  const runtimeWsUrl = String(runtimeConfig?.endpoints?.wsUrl || "").trim();
  const defaultApiUrl = trimTrailingSlash(DEFAULT_CONFIG?.endpoints?.apiUrl || "");
  const defaultWsUrl = String(DEFAULT_CONFIG?.endpoints?.wsUrl || "").trim();
  const uid = String(mergedEndpoints?.uid || "").trim();

  const shouldAutoDeriveWsUrl =
    !!runtimeApiUrl &&
    (
      !runtimeWsUrl ||
      (runtimeApiUrl !== defaultApiUrl && runtimeWsUrl === defaultWsUrl)
    );

  if (shouldAutoDeriveWsUrl) {
    const token =
      (typeof window !== "undefined" && window.agenticToken) || "";
    const derivedWsUrl = deriveWsUrlFromApi({
      apiUrl: runtimeApiUrl,
      uid,
      token,
    });
    if (derivedWsUrl) {
      merged.endpoints = {
        ...mergedEndpoints,
        wsUrl: derivedWsUrl,
      };
    }
  }

  return merged;
};

const resolveChatbotScriptUrl = () => {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return "";
  }

  const capturedUrl = window.__SU_CHAT_SCRIPT_URL__;
  if (typeof capturedUrl === "string" && capturedUrl.trim()) {
    return capturedUrl.trim();
  }

  const currentScript = document.currentScript;
  if (currentScript?.src) {
    return currentScript.src;
  }

  const scripts = Array.from(document.getElementsByTagName("script"));
  const chatbotScript = scripts.reverse().find((script) =>
    CHATBOT_SCRIPT_NAME_PATTERN.test(script?.src || ""),
  );

  return chatbotScript?.src || "";
};

const resolveCandidateConfigUrls = () => {
  if (typeof window === "undefined") {
    return [];
  }

  const urls = [];
  const addCandidate = (url) => {
    if (!url || urls.includes(url)) {
      return;
    }
    urls.push(url);
  };

  const scriptUrl = resolveChatbotScriptUrl();
  if (scriptUrl) {
    try {
      addCandidate(new URL("config.json", scriptUrl).toString());
    } catch {
      // ignore malformed script URL
    }
  }

  try {
    addCandidate(new URL("config.json", window.location.href).toString());
  } catch {
    // ignore malformed page URL
  }

  return urls;
};

const fetchConfigFromUrl = async (url) => {
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = await response.json().catch(() => null);
    if (!payload || typeof payload !== "object") {
      throw new Error("Invalid config payload");
    }

    return payload;
  } catch (error) {
    console.warn(`Failed to load config from ${url}:`, error);
    return null;
  }
};

export const loadConfig = async () => {
  const candidateUrls = resolveCandidateConfigUrls();

  for (const url of candidateUrls) {
    const runtimeConfig = await fetchConfigFromUrl(url);
    if (runtimeConfig) {
      const normalized = normalizeRuntimeConfig(runtimeConfig);
      if (typeof window !== "undefined") {
        window.__SU_CHAT_CONFIG_URL__ = url;
        window.__SU_CHAT_CONFIG__ = normalized;
      }
      return normalized;
    }
  }

  if (typeof window !== "undefined") {
    window.__SU_CHAT_CONFIG_URL__ = "embedded-default";
    window.__SU_CHAT_CONFIG__ = DEFAULT_CONFIG;
  }
  return DEFAULT_CONFIG;
};

// Deep merge utility function
function deepMerge(target, source) {
  const result = { ...target };

  for (const key in source) {
    if (
      source[key] &&
      typeof source[key] === "object" &&
      !Array.isArray(source[key])
    ) {
      result[key] = deepMerge(result[key] || {}, source[key]);
    } else {
      result[key] = source[key];
    }
  }

  return result;
}
