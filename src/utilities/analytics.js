import { apiRequest } from "../services/apiClient";

const sentEventKeys = new Set();
const buildProperties = ({
  properties = {},
  conversationId = "",
  sessionId = "",
  conversationStartTs,
  userEmail = "",
}) => {
  const defaultProperties = {
    user: { email: userEmail || "" },
    sid: sessionId || "",
    conversationId,
    conversationStartTs,
  };

  return {
    ...defaultProperties,
    ...properties,
  };
};

const buildDedupKey = (sid, eventName, properties = {}) => {
  const identifier =
    properties?.queryId || properties?.messageId || properties?.content || "";
  if (!sid || !identifier) return null;
  return `${sid}:${eventName || "event"}:${identifier}`;
};

export const resetAnalyticsSession = () => {
  sentEventKeys.clear();
};

export const sendAnalyticsEvent = async ({
  analyticsConfig,
  apiBase = "",
  conversationId = "",
  sessionId = "",
  eventName,
  conversationStartTs,
  properties = {},
  userEmail = "",
}) => {
  if (!analyticsConfig?.enabled || !analyticsConfig?.uid || !conversationId) {
    return;
  }

  if (typeof fetch !== "function") return;

  const dedupKey = buildDedupKey(conversationId, eventName, properties);
  if (dedupKey && sentEventKeys.has(dedupKey)) {
    return;
  }

  const timestamp = new Date().toISOString();
  const payload = {
    analyticsId: conversationId,
    entity: analyticsConfig.entity || "conversation",
    eventName: eventName || analyticsConfig.eventName || "conversation_start",
    properties: buildProperties({
      properties,
      conversationId,
      sessionId,
      conversationStartTs: conversationStartTs || timestamp,
      userEmail: userEmail || analyticsConfig.userEmail || "",
    }),
    uid: analyticsConfig.uid,
    ts: timestamp,
  };

  const headers = {
    "content-type": "application/json",
    ...analyticsConfig.headers,
  };

  const pathMap = {
    conversation_initialization: "capabilities",
    conversation_start: "save-analytics",
    conversation_end: "save-analytics",
    message: "conversationAi",
    message_feedback: "feedback",
    conversation_feedback: "feedback",
    suggestions: "suggestions",
  };

  const normalizedBase =
    analyticsConfig.baseUrl ||
    (analyticsConfig.url || "")
      .replace(/\/save-analytics\/?$/, "")
      .replace(/\/$/, "") ||
    (apiBase
      ? `${apiBase.replace(/\/$/, "")}/su-agent-suite/tex/api/analytics`
      : "");

  const path =
    pathMap[eventName || ""] ||
    pathMap[analyticsConfig.eventName] ||
    "conversationAi";

  if (!normalizedBase) return;

  const endpoint = `${normalizedBase}/${path}`;

  if (dedupKey) {
    sentEventKeys.add(dedupKey);
  }

  await apiRequest({
    url: endpoint,
    method: "POST",
    headers,
    data: payload,
    credentials: "omit",
    mode: "cors",
  }).catch((error) => {
    console.error("Analytics request failed:", error);
  });
};
