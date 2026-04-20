import { crypto, generateSessionString } from "./session";
import { getSessionValue, setSessionValue, clearSessionValue } from "./storage";

const normalizeValueSource = (source) => {
  if (!source) return [];
  if (typeof source === "string") return [source];
  if (Array.isArray(source)) return source;
  return [];
};

const serializeFilterItem = (item) => {
  if (!item) return null;
  if (typeof item === "string") {
    const value = item.trim();
    return value ? value : null;
  }

  const valueCandidates = [
    normalizeValueSource(item.value),
    normalizeValueSource(item.filter),
    normalizeValueSource(item.filters),
    normalizeValueSource(item.values),
    normalizeValueSource(item?.filter?.values),
  ].flat();

  const normalizedValues = valueCandidates
    .map((value) => `${value || ""}`.trim())
    .filter(Boolean);

  if (!normalizedValues.length) return null;

  const prefix = item?.type ? `${item.type}:` : "";
  return `${prefix}${normalizedValues.sort().join(",")}`;
};

export const deriveFilterKey = (selectedFilters = []) => {
  const segments = selectedFilters
    .map((item) => serializeFilterItem(item))
    .filter(Boolean);

  if (!segments.length) {
    return "all";
  }

  return segments.sort().join("|");
};

const HEX_COLOR = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
const HSL_TRIPLE = /^\s*\d+(\.\d+)?\s+\d+(\.\d+)?%\s+\d+(\.\d+)?%\s*$/i;

const hexToHsl = (hex) => {
  const raw = hex.replace("#", "");
  if (raw.length !== 3 && raw.length !== 6) return null;
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  const int = parseInt(full, 16);
  const r = ((int >> 16) & 255) / 255;
  const g = ((int >> 8) & 255) / 255;
  const b = (int & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h;
  let s;
  const l = (max + min) / 2;

  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return `${(h * 360).toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(
    1,
  )}%`;
};

const toHslTriplet = (value, fallbackHex) => {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (HEX_COLOR.test(trimmed)) {
      return hexToHsl(trimmed);
    }

    const hslMatch = trimmed.match(
      /^hsla?\(\s*([\d.+-]+)(deg)?\s*,\s*([\d.+-]+)%\s*,\s*([\d.+-]+)%/i,
    );
    if (hslMatch) {
      return `${hslMatch[1]} ${hslMatch[3]}% ${hslMatch[4]}%`;
    }

    if (HSL_TRIPLE.test(trimmed)) {
      return trimmed;
    }
  }

  return hexToHsl(fallbackHex);
};

const DEFAULT_THEME_COLORS = {
  primary: "#13ac5f",
  primaryForeground: "#ffffff",
  secondary: "#f1f5f9",
  secondaryForeground: "#0f172a",
  background: "#ffffff",
  foreground: "#0f172a",
  muted: "#f8fafc",
  mutedForeground: "#64748b",
  border: "#e2e8f0",
  input: "#e2e8f0",
  ring: "#13ac5f",
  destructive: "#ef4444",
  destructiveForeground: "#ffffff",
};

export const buildCssVariables = (theme = {}, layout = {}) => {
  const palette = {
    primary: theme.primaryColor || DEFAULT_THEME_COLORS.primary,
    primaryForeground:
      theme.primaryForeground || DEFAULT_THEME_COLORS.primaryForeground,
    secondary: theme.secondaryColor || DEFAULT_THEME_COLORS.secondary,
    secondaryForeground:
      theme.secondaryForeground || DEFAULT_THEME_COLORS.secondaryForeground,
    background: theme.backgroundColor || DEFAULT_THEME_COLORS.background,
    foreground: theme.foregroundColor || DEFAULT_THEME_COLORS.foreground,
    muted: theme.mutedColor || DEFAULT_THEME_COLORS.muted,
    mutedForeground:
      theme.mutedForeground || DEFAULT_THEME_COLORS.mutedForeground,
    border: theme.borderColor || DEFAULT_THEME_COLORS.border,
    input: theme.inputBorderColor || DEFAULT_THEME_COLORS.input,
    ring: theme.ringColor || DEFAULT_THEME_COLORS.ring,
    destructive: theme.destructiveColor || DEFAULT_THEME_COLORS.destructive,
    destructiveForeground:
      theme.destructiveForeground || DEFAULT_THEME_COLORS.destructiveForeground,
  };

  const hslPalette = {
    "--background": toHslTriplet(
      palette.background,
      DEFAULT_THEME_COLORS.background,
    ),
    "--foreground": toHslTriplet(
      palette.foreground,
      DEFAULT_THEME_COLORS.foreground,
    ),
    "--muted": toHslTriplet(palette.muted, DEFAULT_THEME_COLORS.muted),
    "--muted-foreground": toHslTriplet(
      palette.mutedForeground,
      DEFAULT_THEME_COLORS.mutedForeground,
    ),
    "--border": toHslTriplet(palette.border, DEFAULT_THEME_COLORS.border),
    "--input": toHslTriplet(palette.input, DEFAULT_THEME_COLORS.input),
    "--ring": toHslTriplet(palette.ring, DEFAULT_THEME_COLORS.ring),
    "--primary": toHslTriplet(palette.primary, DEFAULT_THEME_COLORS.primary),
    "--primary-foreground": toHslTriplet(
      palette.primaryForeground,
      DEFAULT_THEME_COLORS.primaryForeground,
    ),
    "--secondary": toHslTriplet(
      palette.secondary,
      DEFAULT_THEME_COLORS.secondary,
    ),
    "--secondary-foreground": toHslTriplet(
      palette.secondaryForeground,
      DEFAULT_THEME_COLORS.secondaryForeground,
    ),
    "--destructive": toHslTriplet(
      palette.destructive,
      DEFAULT_THEME_COLORS.destructive,
    ),
    "--destructive-foreground": toHslTriplet(
      palette.destructiveForeground,
      DEFAULT_THEME_COLORS.destructiveForeground,
    ),
    "--card": toHslTriplet(palette.background, DEFAULT_THEME_COLORS.background),
    "--card-foreground": toHslTriplet(
      palette.foreground,
      DEFAULT_THEME_COLORS.foreground,
    ),
    "--popover": toHslTriplet(
      palette.background,
      DEFAULT_THEME_COLORS.background,
    ),
    "--popover-foreground": toHslTriplet(
      palette.foreground,
      DEFAULT_THEME_COLORS.foreground,
    ),
  };

  return {
    "--primary-color": palette.primary,
    "--primary-foreground": palette.primaryForeground,
    "--secondary-color": palette.secondary,
    "--secondary-foreground": palette.secondaryForeground,
    "--background-color": palette.background,
    "--foreground-color": palette.foreground,
    "--muted-color": palette.muted,
    "--muted-foreground": palette.mutedForeground,
    "--border-color": palette.border,
    "--input-border-color": palette.input,
    "--ring-color": palette.ring,
    "--destructive-color": palette.destructive,
    "--destructive-foreground": palette.destructiveForeground,
    "--success-color": theme.successColor || "#10b981",
    "--warning-color": theme.warningColor || "#f59e0b",
    "--info-color": theme.infoColor || "#3b82f6",
    "--header-bg": theme.headerBackgroundColor || "#f8fafc",
    "--header-text": theme.headerTextColor || "#ffffff",
    "--header-border": theme.headerBorderColor || "#e2e8f0",
    "--user-bubble-color": theme.userBubbleColor || "#13ac5f",
    "--user-bubble-text": theme.userBubbleTextColor || "#ffffff",
    "--assistant-bubble-color": theme.assistantBubbleColor || "#f1f5f9",
    "--assistant-bubble-text": theme.assistantBubbleTextColor || "#0f172a",
    "--send-button-color": theme.sendButtonColor || "#01524E",
    "--send-button-hover": theme.sendButtonHoverColor || "#013d3a",
    "--send-button-text": theme.sendButtonTextColor || "#ffffff",
    "--connected-color": theme.connectedColor || "#10b981",
    "--connecting-color": theme.connectingColor || "#f59e0b",
    "--disconnected-color": theme.disconnectedColor || "#ef4444",
    "--offline-color": theme.offlineColor || "#f59e0b",
    "--font-family": theme.fontFamily || "system-ui, -apple-system, sans-serif",
    "--font-size": theme.fontSize || "14px",
    "--font-weight": theme.fontWeight || "400",
    "--line-height": theme.lineHeight || "1.5",
    "--border-radius": theme.borderRadius || "0.5rem",
    "--chat-bubble-radius": theme.chatBubbleRadius || "0.75rem",
    "--button-radius": theme.buttonRadius || "0.5rem",
    "--input-radius": theme.inputRadius || "0.75rem",
    "--modal-radius": theme.modalRadius || "0.75rem",
    "--modal-shadow":
      theme.modalShadow || "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
    "--button-shadow": theme.buttonShadow || "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
    "--chat-bubble-shadow": theme.chatBubbleShadow || "none",
    "--animation-duration": theme.animationDuration || "200ms",
    "--modal-width": layout.modalWidth || "80vw",
    "--modal-height": layout.modalHeight || "80vh",
    "--modal-max-width": layout.modalMaxWidth || "800px",
    "--modal-max-height": layout.modalMaxHeight || "600px",
    "--modal-min-width": layout.modalMinWidth || "320px",
    "--modal-min-height": layout.modalMinHeight || "400px",
    "--message-spacing": layout.messageSpacing || "12px",
    "--message-padding": layout.messagePadding || "12px 16px",
    "--input-min-height": layout.inputMinHeight || "40px",
    "--input-max-height": layout.inputMaxHeight || "128px",
    "--input-padding": layout.inputPadding || "12px 16px",
    "--header-padding": layout.headerPadding || "12px",
    "--floating-button-size": layout.floatingButtonSize || "56px",
    "--floating-button-offset": layout.floatingButtonOffset || "16px",
    ...hslPalette,
    ...theme.cssVars,
  };
};

export const resolveStatusMeta = (config, connectionStatus, text = {}) => {
  if (config.isOffline) {
    return {
      color: "var(--offline-color)",
      label: text.offlineText || "Offline mode",
    };
  }

  if (connectionStatus === "connected") {
    return {
      color: "var(--connected-color)",
      label: text.connectedText || "Online",
    };
  }

  if (connectionStatus === "connecting") {
    return {
      color: "var(--connecting-color)",
      label: text.connectingText || "Connecting…",
    };
  }

  // if (connectionStatus === "retrying") {
  //   return {
  //     color: "var(--connecting-color)",
  //     label: text.reconnectingText || "Reconnecting…",
  //   };
  // }

  return {
    color: "var(--disconnected-color)",
    label: text.disconnectedText || "Disconnected",
  };
};

export const ensureUserSession = () => {
  const existing = getSessionValue("UserSession");
  if (existing) return existing;
  const userSession = generateSessionString(10);
  setSessionValue("UserSession", userSession);
  return userSession;
};

export const createUserMessage = ({ content, files = [], images = [] }) => ({
  id: crypto(10),
  role: "user",
  content,
  files,
  images,
  createdAt: Date.now(),
});

export const createAssistantMessage = (content) => ({
  id: crypto(10),
  role: "assistant",
  content,
  createdAt: Date.now(),
});

export const buildHistoryTuples = (
  messagesByFilter = {},
  selectedFilters,
  storageKey,
) => {
  const persistedState =
    storageKey && typeof storageKey === "string"
      ? getSessionValue(storageKey)
      : null;

  const stateMessages =
    persistedState?.messagesByFilter &&
    Object.keys(persistedState.messagesByFilter).length > 0
      ? persistedState.messagesByFilter
      : messagesByFilter || {};

  const key = deriveFilterKey(selectedFilters);
  const sourceMessages =
    selectedFilters?.length === 0
      ? Object.values(stateMessages).flat()
      : stateMessages?.[key] || [];

  const normalizeEntry = (entry) => {
    if (!entry) return null;
    if (Array.isArray(entry) && entry.length >= 2) {
      return entry[0] === "human" || entry[0] === "user"
        ? ["human", entry[1] || ""]
        : ["assistant", entry[1] || ""];
    }
    if (typeof entry === "object") {
      if (entry.role === "user" || entry.role === "human") {
        return ["human", entry.content || ""];
      }
      if (entry.role === "assistant" || entry.role === "ai") {
        return ["assistant", entry.content || ""];
      }
    }
    if (typeof entry === "string") {
      return ["human", entry];
    }
    return null;
  };

  const history = [];
  const seen = new Set();

  const pushNormalized = (entry) => {
    if (!entry) return;
    const [role, content] = entry;
    const key = `${role}:${content || ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    history.push([role, content || ""]);
  };

  sourceMessages.forEach((msg) => {
    if (msg.role === "user") {
      pushNormalized(["human", msg.content || ""]);
    }
    if (msg.role === "assistant") {
      pushNormalized(["assistant", msg.content || ""]);
    }
  });

  return history;
};

export const buildSuggestionHistory = (messages = []) =>
  messages.map((msg) => ({
    content: msg.content,
    messageId: msg.id || msg.messageId,
    role: msg.role,
    sources: msg.sources || [],
    createdAt: new Date(msg.createdAt || Date.now()).toISOString(),
  }));

export const buildChatPayload = ({
  content,
  history = [],
  config,
  conversationId,
  selectedFilters,
  userSessionId,
  sessionId,
  liveAgentSession,
  additionalMetadata = [],
}) => {
  // Only send the two most recent history entries to keep requests light
  const trimmedHistory = Array.isArray(history) ? history.slice(-2) : [];
  const liveAgentConversationId = liveAgentSession?.conversationId || "";
  const liveAgentActive = Boolean(
    liveAgentSession?.active &&
    liveAgentSession?.platform &&
    liveAgentConversationId,
  );
  const liveAgentUserId =
    liveAgentSession?.liveAgentUserId || liveAgentConversationId || "";
  const liveAgentAccessToken =
    liveAgentSession?.accessToken || liveAgentSession?.token || "";
  const handoffQueue = config?.handoff?.chatQueue || "";
  const metadataEntries = [];
  if (handoffQueue) {
    metadataEntries.push({ type: "handoffQueue", value: handoffQueue });
  }
  if (Array.isArray(additionalMetadata)) {
    additionalMetadata.forEach((entry) => {
      if (entry && entry.type && entry.value) {
        metadataEntries.push(entry);
      }
    });
  }
  const liveAgentHandover = {
    conversationId: liveAgentActive
      ? liveAgentConversationId
      : conversationId || "",
    liveAgentTransfer: liveAgentActive,
    platform: liveAgentActive ? liveAgentSession?.platform || "" : "",
    userId: liveAgentActive ? liveAgentSession?.userId || "" : "",
    liveAgentUserId: liveAgentActive ? liveAgentUserId : "",
    accessToken: liveAgentActive ? liveAgentAccessToken : "",
    agentHeader: false,
    endLiveChat: false,
  };

  return {
    type: "message",
    message: {
      chatId: crypto(16),
      content,
    },
    focusMode: "webSearch",
    history: trimmedHistory,
    uid: config.endpoints?.uid,
    metadata: metadataEntries,
    liveAgentHandover: JSON.stringify(liveAgentHandover),
    conversationId: conversationId || "",
    filters: selectedFilters,
    userSessionId,
    ses: sessionId || "",
  };
};
