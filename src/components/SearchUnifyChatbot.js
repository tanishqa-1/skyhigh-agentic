import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  lazy,
  Suspense,
  forwardRef,
} from "react";
import { v4 as uuidv4 } from "uuid";
import { useDispatch, useSelector } from "react-redux";
import { useWebSocket } from "../hooks/useWebSocket";
import { useLiveAgentStream } from "../live-agent";
import { ChatLauncherButton } from "./chatbot/ChatLauncherButton";
import { useChatAttachments } from "../hooks/useChatAttachments";
import { useChatScroll } from "../hooks/useChatScroll";
import { useIncomingMessages } from "../hooks/useIncomingMessages";
import {
  sendAnalyticsEvent,
  resetAnalyticsSession,
} from "../utilities/analytics";
import {
  addMessage,
  selectChatState,
  selectMessages,
  selectSuggestions,
  selectChatStatus,
  selectMessagesByFilter,
  selectCurrentFilterKey,
  setOpen,
  setFilters,
  setSelectedFilters,
  setSuggestions,
  setLoadingSuggestions,
  setSending,
  setThinking,
  updateMessage,
  setMessages,
  setMessagesByFilter,
  setConversationId,
  setIsSearchMode,
  hydrateChat,
} from "../store/chatSlice";
import { persistKey } from "../store";
import {
  buildCssVariables,
  resolveStatusMeta,
  ensureUserSession,
  createUserMessage,
  createAssistantMessage,
  buildHistoryTuples,
  buildSuggestionHistory,
  buildChatPayload,
  deriveFilterKey,
} from "../utilities/chat";
import { fetchSuggestions as requestSuggestions } from "../utilities/suggestions";
import {
  getSessionValue,
  clearSessionValue,
  setSessionValue,
} from "../utilities/storage";
import { getAnalyticsSid, generateSessionString } from "../utilities/session";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isValidUuid = (value) =>
  typeof value === "string" && uuidPattern.test(value);

const ChatModal = lazy(() =>
  import("./chatbot/ChatModal").then((mod) => ({ default: mod.ChatModal })),
);
// const GPTRealtimePanel = lazy(() => import("../utilities/voiceTalk"));

export const SearchUnifyChatbot = forwardRef(
  ({ config, conversationId }, ref) => {
    const dispatch = useDispatch();
    const chatState = useSelector(selectChatState);
    const messages = useSelector(selectMessages);
    const messagesByFilter = useSelector(selectMessagesByFilter);
    const { suggestions, loading: loadingSuggestions } =
      useSelector(selectSuggestions);
    const { sending, thinking } = useSelector(selectChatStatus);
    const currentFilterKey = useSelector(selectCurrentFilterKey);

    const {
      open,
      filters,
      selectedFilters,
      conversationId: storedConversation,
      isSearchMode = false,
    } = chatState;

    const [input, setInput] = useState("");
    const [isHydrated, setIsHydrated] = useState(false);
    const [searchReloadKey, setSearchReloadKey] = useState(0);
    const [conversationFeedback, setConversationFeedback] = useState(null);
    const [conversationFeedbackPending, setConversationFeedbackPending] =
      useState(false);
    const [conversationFeedbackError, setConversationFeedbackError] =
      useState("");
    const [aggregationFilterKey, setAggregationFilterKey] = useState("");
    const [locationFilterKey, setLocationFilterKey] = useState("");
    const [liveAgentSession, setLiveAgentSession] = useState({
      active: false,
      platform: "",
      token: "",
      accessToken: "",
      orgDetails: {},
      conversationId: "",
      userId: "",
      liveAgentUserId: "",
      agentName: "",
      agentAvatarUrl: "",
    });
    const [voicePushToTalkActive, setVoicePushToTalkActive] = useState(false);
    const [voiceMuted, setVoiceMuted] = useState(false);
    const [voiceStatus, setVoiceStatus] = useState("idle");
    const [voiceError, setVoiceError] = useState("");
    const [unreadLiveAgent, setUnreadLiveAgent] = useState(0);
    const [toast, setToast] = useState("");
    const sessionIdRef = useRef(getAnalyticsSid() || "");

    const conversationStartTsRef = useRef(new Date().toISOString());
    const conversationStartedRef = useRef(false);
    const messagesRef = useRef(messages);
    const previousOpenRef = useRef(open);
    const capabilitiesFetchedRef = useRef(false);
    const capabilitiesRef = useRef([]);
    const voiceUserMessageIdRef = useRef(null);
    const voiceTurnUserMessageIdRef = useRef(null);
    const voiceAssistantMessageIdRef = useRef(null);
    const voiceAssistantBufferRef = useRef("");

    useEffect(() => {
      messagesRef.current = messages;
    }, [messages]);

    // reset unread counter when widget opens
    useEffect(() => {
      if (open) {
        setUnreadLiveAgent(0);
      }
    }, [open]);

    // toast on live agent state changes
    const prevLiveAgentActiveRef = useRef(liveAgentSession.active);
    useEffect(() => {
      const wasActive = prevLiveAgentActiveRef.current;
      if (!wasActive && liveAgentSession.active) {
        setToast("Connected to a live agent.");
      } else if (wasActive && !liveAgentSession.active) {
        setToast("Returned to assistant.");
      }
      prevLiveAgentActiveRef.current = liveAgentSession.active;
      if (toast) {
        const t = setTimeout(() => setToast(""), 4000);
        return () => clearTimeout(t);
      }
      return undefined;
    }, [liveAgentSession.active, toast]);

    useEffect(() => {
      if (sessionIdRef.current) return;
      sessionIdRef.current = getAnalyticsSid() || generateSessionString(12);
    }, []);

    // Safeguard: if config isn't ready yet, bail out quietly
    if (!config) {
      return null;
    }

    const configFilters = useMemo(
      () => config?.accessibility?.filters || {},
      [config?.accessibility?.filters],
    );

    const brand = config?.brand || {};
    const theme = config?.theme || {};
    const layout = config?.layout || {};
    const behavior = config?.behavior || {};
    const text = config?.text || {};

    const resolvedConversationId = useMemo(() => {
      const sessionConversation = getSessionValue("conversationId");
      const candidate =
        (conversationId && isValidUuid(conversationId) && conversationId) ||
        (storedConversation &&
          isValidUuid(storedConversation) &&
          storedConversation) ||
        (sessionConversation &&
          isValidUuid(sessionConversation) &&
          sessionConversation) ||
        "";
      return candidate;
    }, [conversationId, storedConversation]);

    const refreshSessionId = useCallback(() => {
      const nextSid =
        getAnalyticsSid() || sessionIdRef.current || generateSessionString(12);
      sessionIdRef.current = nextSid;
      return nextSid;
    }, []);

    const regenerateConversationId = useCallback(() => {
      const nextConversationId = uuidv4();
      setSessionValue("conversationId", nextConversationId);
      dispatch(setConversationId(nextConversationId));
      conversationStartTsRef.current = new Date().toISOString();
      conversationStartedRef.current = false;
      refreshSessionId();
      return nextConversationId;
    }, [dispatch, refreshSessionId]);

    useEffect(() => {
      if (!resolvedConversationId) return;
      conversationStartTsRef.current = new Date().toISOString();
      conversationStartedRef.current = false;
      refreshSessionId();
    }, [refreshSessionId, resolvedConversationId]);

    const behaviorConfig = useMemo(
      () => ({
        initialOpen: behavior?.initialOpen ?? false,
        position: behavior?.position ?? "bottom-right",
        storageKey: behavior?.storageKey ?? "su-chatbot-v1",
        placeholder:
          behavior?.placeholder ??
          text?.inputPlaceholder ??
          "Ask me anything...",
        suggestions: behavior?.suggestions ?? [],
        enableFileUpload: behavior?.enableFileUpload ?? true,
        maxFiles: behavior?.maxFiles ?? 4,
        maxFileSizeMb: behavior?.maxFileSizeMb ?? 10,
        showFeedback: behavior?.showFeedback ?? true,
        autoFocus: behavior?.autoFocus ?? true,
        autoScroll: behavior?.autoScroll ?? true,
        closeOnOutsideClick: behavior?.closeOnOutsideClick ?? true,
        showTypingIndicator: behavior?.showTypingIndicator ?? true,
        smoothScroll: behavior?.smoothScroll ?? true,
        enableSuggestions: behavior?.enableSuggestions ?? true,
      }),
      [behavior, text],
    );
    const sessionStorageKey = behaviorConfig.storageKey || persistKey;

    useEffect(() => {
      if (!sessionStorageKey) return;
      if (chatState.messages?.length) return;
      const storedState = getSessionValue(sessionStorageKey);
      if (storedState?.messages?.length) {
        dispatch(hydrateChat(storedState));
      }
    }, [chatState.messages?.length, dispatch, sessionStorageKey]);

    const {
      pendingFiles,
      pendingImages,
      processingFiles,
      attachFiles,
      attachImages,
      removePendingFile,
      removePendingImage,
      clearAttachments,
      buildAttachmentContent,
      getFilesPayload,
      getImagesPayload,
      hasAttachments,
    } = useChatAttachments(behaviorConfig);

    const {
      scrollRef,
      isScrollLocked,
      setIsScrollLocked,
      scrollToBottom,
      autoScrollIfAllowed,
    } = useChatScroll(behaviorConfig, open);

    // Initial hydration
    useEffect(() => {
      dispatch(setLoadingSuggestions(false));
      dispatch(setThinking(false));
      dispatch(setSending(false));
      setTyping(false);
      dispatch(setSuggestions(behaviorConfig?.suggestions));
      setIsHydrated(true);
    }, [behaviorConfig?.suggestions, dispatch]);

    // Keep chat history available on the window object for legacy consumers
    useEffect(() => {
      if (typeof window === "undefined") return;
      const historyTuples = buildHistoryTuples(
        messagesByFilter,
        selectedFilters,
        sessionStorageKey,
      );
      window.searchunifyChatHistory = historyTuples;
      window.suChatHistory = historyTuples;
      window.searchunify = {
        ...(window.searchunify || {}),
        chatHistory: historyTuples,
      };
    }, [messagesByFilter, selectedFilters, sessionStorageKey]);

    useEffect(() => {
      if (!isHydrated || !sessionStorageKey) return;
      setSessionValue(sessionStorageKey, chatState);
    }, [chatState, isHydrated, sessionStorageKey]);

    // Conversation ID management
    useEffect(() => {
      if (resolvedConversationId) {
        setSessionValue("conversationId", resolvedConversationId);
        if (resolvedConversationId !== storedConversation) {
          dispatch(setConversationId(resolvedConversationId));
        }
      } else {
        regenerateConversationId();
      }
    }, [
      dispatch,
      regenerateConversationId,
      resolvedConversationId,
      storedConversation,
    ]);

    useEffect(() => {
      setConversationFeedback(null);
      setConversationFeedbackError("");
      setConversationFeedbackPending(false);
    }, [resolvedConversationId]);

    // Initial open based on behavior config
    useEffect(() => {
      const persistedState = getSessionValue(persistKey);
      if (!persistedState) {
        dispatch(setOpen(behaviorConfig.initialOpen));
      }
    }, [behaviorConfig.initialOpen, dispatch]);

    // Filters
    useEffect(() => {
      dispatch(
        setFilters({
          filtersEnabled: config?.accessibility?.filtersEnable || false,
          filters: config?.accessibility?.filters || null,
        }),
      );
      if (typeof console !== "undefined") {
        console.log("[chatbot] filters config set", {
          filtersEnabled: config?.accessibility?.filtersEnable,
          filters: config?.accessibility?.filters,
        });
      }
    }, [config?.accessibility, dispatch]);

    // Suggestions from config
    useEffect(() => {
      if (!suggestions.length && behaviorConfig.suggestions?.length) {
        dispatch(setSuggestions(behaviorConfig.suggestions));
      }
    }, [behaviorConfig.suggestions, dispatch, suggestions.length]);

    // Welcome message
    useEffect(() => {
      if (!isHydrated || !open) return;
      if (!text?.welcomeMessage || messages.length > 0) return;
      const welcome = createAssistantMessage(text.welcomeMessage);
      dispatch(setMessages([welcome]));
      dispatch(setMessagesByFilter({ [currentFilterKey]: [welcome] }));
    }, [
      currentFilterKey,
      dispatch,
      isHydrated,
      messages.length,
      open,
      text?.welcomeMessage,
    ]);

    const trackAnalyticsEvent = useCallback(
      async ({
        eventName = "message",
        properties = {},
        sessionId,
        userEmail,
      }) => {
        const analyticsConfig = config?.analytics;
        if (!analyticsConfig?.enabled) return null;

        const conversationIdValue =
          resolvedConversationId ||
          getSessionValue("conversationId") ||
          getSessionValue("UserSession") ||
          "";

        if (!conversationIdValue) return null;

        const sid =
          sessionId ||
          sessionIdRef.current ||
          refreshSessionId() ||
          generateSessionString(12);

        return sendAnalyticsEvent({
          analyticsConfig,
          apiBase: config?.endpoints?.apiUrl,
          conversationId: conversationIdValue,
          sessionId: sid,
          conversationStartTs: conversationStartTsRef.current,
          eventName,
          properties,
          userEmail:
            userEmail ||
            analyticsConfig?.userEmail ||
            config?.user?.email ||
            "",
        });
      },
      [
        config?.analytics,
        config?.endpoints?.apiUrl,
        refreshSessionId,
        resolvedConversationId,
      ],
    );

    const fetchCapabilities = useCallback(
      async (force = false) => {
        if (capabilitiesFetchedRef.current && !force) return;

        const apiBase = config?.endpoints?.apiUrl?.replace(/\/$/, "");
        const uid = config?.analytics?.uid || config?.endpoints?.uid;
        if (!apiBase || !uid) return;

        const capabilitiesUrl = `${apiBase}/su-agent-suite/tex/api/agents/${uid}/capabilities`;
        const headers = {
          accept: "application/json",
          "content-type": "application/json",
          ...(config?.endpoints?.headers || {}),
        };

        try {
          const response = await fetch(capabilitiesUrl, {
            method: "GET",
            headers,
            credentials: "omit",
            mode: "cors",
          });
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          const payload = await response.json().catch(() => null);
          const tools =
            (Array.isArray(payload?.data) && payload.data) ||
            (Array.isArray(payload) && payload) ||
            [];
          capabilitiesRef.current = tools;
          capabilitiesFetchedRef.current = true;
          if (typeof window !== "undefined") {
            window.searchunifyCapabilities = tools;
          }
        } catch (error) {
          capabilitiesFetchedRef.current = true;
          console.error("Failed to fetch agent capabilities:", error);
        }
      },
      [
        config?.analytics?.uid,
        config?.endpoints?.apiUrl,
        config?.endpoints?.headers,
      ],
    );

    useEffect(() => {
      fetchCapabilities();
    }, [fetchCapabilities]);

    useEffect(() => {
      if (!open) {
        setVoicePushToTalkActive(false);
        setVoiceMuted(false);
        setVoiceStatus("idle");
        voiceAssistantBufferRef.current = "";
        voiceAssistantMessageIdRef.current = null;
        voiceUserMessageIdRef.current = null;
        voiceTurnUserMessageIdRef.current = null;
      }
    }, [open]);

    useEffect(() => {
      if (
        voicePushToTalkActive &&
        (voiceStatus === "idle" || voiceStatus === "error")
      ) {
        setVoicePushToTalkActive(false);
      }
    }, [voicePushToTalkActive, voiceStatus]);

    const refreshSuggestions = useCallback(async () => {
      if (!behaviorConfig.enableSuggestions) return;
      try {
        dispatch(setLoadingSuggestions(true));
        const history = buildSuggestionHistory(messagesRef.current);
        const nextSuggestions = await requestSuggestions({
          config,
          history,
        });
        dispatch(setSuggestions(nextSuggestions));
      } catch (error) {
        console.warn("Failed to fetch suggestions:", error);
        dispatch(setLoadingSuggestions(false));
        dispatch(setSuggestions(behaviorConfig.suggestions));
      } finally {
        dispatch(setLoadingSuggestions(false));
      }
    }, [
      behaviorConfig.enableSuggestions,
      behaviorConfig.suggestions,
      config,
      dispatch,
    ]);

    const handleConversationEnd = useCallback(
      async (reason) => {
        const sid = refreshSessionId();
        await trackAnalyticsEvent({
          eventName: "conversation_end",
          properties: {
            conversationEnded: true,
            reason: reason || "server_signal",
          },
          sessionId: sid,
        });
        resetAnalyticsSession();
        conversationStartedRef.current = false;
        setConversationFeedback(null);
        setConversationFeedbackError("");
        setConversationFeedbackPending(false);
        capabilitiesFetchedRef.current = false;
        fetchCapabilities(true);
        regenerateConversationId();
      },
      [
        fetchCapabilities,
        regenerateConversationId,
        refreshSessionId,
        trackAnalyticsEvent,
      ],
    );

    const handleVoiceUserTranscript = useCallback(
      (transcript, isComplete) => {
        const textValue = (transcript || "").trim();
        if (!textValue) return;

        const targetFilterKey = currentFilterKey || "all";
        const assistantMessageId = voiceAssistantMessageIdRef.current;
        let messageId =
          voiceUserMessageIdRef.current || voiceTurnUserMessageIdRef.current;

        // If assistant has already started streaming and no user bubble exists
        // for this turn, attach transcript as voice metadata on assistant
        // instead of injecting a late user message that appears out of order.
        if (!messageId && assistantMessageId) {
          dispatch(
            updateMessage({
              messageId: assistantMessageId,
              patch: {
                inputMode: "voice",
                voiceInputText: textValue,
              },
            }),
          );
          if (isComplete) {
            voiceUserMessageIdRef.current = null;
          }
          return;
        }

        if (!messageId) {
          // Create a new user message for this voice transcript turn.
          const userMessage = createUserMessage({ content: textValue });
          messageId = userMessage.id;
          dispatch(
            addMessage({
              filterKey: targetFilterKey,
              message: userMessage,
            }),
          );

          if (!conversationStartedRef.current) {
            trackAnalyticsEvent({
              eventName: "conversation_start",
              properties: { role: "user", messageId: userMessage.id },
              sessionId: refreshSessionId(),
            });
            conversationStartedRef.current = true;
          }
        } else {
          // Update the existing message with the latest transcript
          // This happens async - even if assistant has already started responding
          dispatch(
            updateMessage({
              messageId,
              patch: { content: textValue },
            }),
          );
        }

        voiceTurnUserMessageIdRef.current = messageId;
        voiceUserMessageIdRef.current = messageId;

        // Clear the ref when transcription is complete
        if (isComplete) {
          voiceUserMessageIdRef.current = null;
        }
      },
      [
        conversationStartedRef,
        currentFilterKey,
        dispatch,
        refreshSessionId,
        trackAnalyticsEvent,
      ],
    );

    const handleVoiceAssistantDelta = useCallback(
      ({ text }) => {
        const delta = typeof text === "string" ? text : "";
        if (!delta) return;

        voiceAssistantBufferRef.current =
          (voiceAssistantBufferRef.current || "") + delta;
        const buffer = voiceAssistantBufferRef.current;
        const targetFilterKey = currentFilterKey || "all";
        const messageId = voiceAssistantMessageIdRef.current;

        if (!messageId) {
          const assistantMessage = createAssistantMessage(buffer);
          voiceAssistantMessageIdRef.current = assistantMessage.id;
          dispatch(
            addMessage({
              filterKey: targetFilterKey,
              message: {
                ...assistantMessage,
                inputMode: "voice",
              },
            }),
          );
        } else {
          dispatch(
            updateMessage({
              messageId,
              patch: {
                content: buffer,
                inputMode: "voice",
              },
            }),
          );
        }
        dispatch(setThinking(true));
      },
      [currentFilterKey, dispatch],
    );

    const handleVoiceAssistantDone = useCallback(
      ({ text, sources }) => {
        const finalText =
          (typeof text === "string" && text.trim()) ||
          voiceAssistantBufferRef.current;

        let content = finalText || "";
        const targetFilterKey = currentFilterKey || "all";

        const normalizedSources = Array.isArray(sources)
          ? sources
              .map((source, index) => {
                const metadata = source?.metadata || {};
                const url = metadata.url || source?.url || "";
                const title =
                  metadata.title || source?.title || metadata?.heading || url;
                return {
                  id: source?.id || source?.messageId || `source-${index}`,
                  ...source,
                  metadata: {
                    ...metadata,
                    url,
                    title,
                  },
                };
              })
              .filter((s) => s?.metadata?.url)
          : undefined;

        const hasSources =
          Array.isArray(normalizedSources) && normalizedSources.length > 0;
        const hasCitationMarkers = /\[\d+\]/.test(content);
        if (hasSources && !hasCitationMarkers) {
          const maxCitations = Math.min(6, normalizedSources.length);
          const markers = Array.from(
            { length: maxCitations },
            (_, i) => `[${i + 1}]`,
          ).join(" ");
          content = `${content}\n\n${markers}`;
        }

        if (!content) {
          voiceAssistantBufferRef.current = "";
          voiceAssistantMessageIdRef.current = null;
          dispatch(setThinking(false));
          return;
        }

        const messageId = voiceAssistantMessageIdRef.current;
        if (!messageId) {
          const assistantMessage = createAssistantMessage(content);
          dispatch(
            addMessage({
              filterKey: targetFilterKey,
              message: {
                ...assistantMessage,
                inputMode: "voice",
                ...(Array.isArray(normalizedSources)
                  ? { sources: normalizedSources }
                  : null),
              },
            }),
          );
        } else {
          dispatch(
            updateMessage({
              messageId,
              patch: {
                content,
                inputMode: "voice",
                ...(Array.isArray(normalizedSources)
                  ? { sources: normalizedSources }
                  : null),
              },
            }),
          );
        }

        voiceAssistantBufferRef.current = "";
        voiceAssistantMessageIdRef.current = null;
        voiceUserMessageIdRef.current = null;
        voiceTurnUserMessageIdRef.current = null;
        dispatch(setThinking(false));
        refreshSuggestions();
      },
      [currentFilterKey, dispatch, refreshSuggestions],
    );

    const handleVoiceAssistantTranscript = useCallback(
      (assistantText) => handleVoiceAssistantDone({ text: assistantText }),
      [handleVoiceAssistantDone],
    );

    const handleVoiceStatusChange = useCallback((nextStatus) => {
      setVoiceStatus(nextStatus);
      if (nextStatus !== "error") {
        setVoiceError("");
      }
    }, []);

    const handleVoiceError = useCallback(
      (message) => {
        const normalized =
          typeof message === "string"
            ? message
            : "Voice session encountered an error";
        setVoiceError(normalized);
        setVoicePushToTalkActive(false);
        setVoiceStatus("error");
        voiceUserMessageIdRef.current = null;
        voiceTurnUserMessageIdRef.current = null;
        dispatch(setThinking(false));
      },
      [dispatch],
    );

    const handlePushToTalkStart = useCallback(() => {
      if (voicePushToTalkActive) {
        return;
      }
      const canStart =
        voiceStatus === "ready" || voiceStatus === "responding";
      if (!canStart) {
        return;
      }
      setVoiceError("");
      voiceUserMessageIdRef.current = null;
      voiceTurnUserMessageIdRef.current = null;
      setVoicePushToTalkActive(true);
    }, [voicePushToTalkActive, voiceStatus]);

    const handlePushToTalkEnd = useCallback(() => {
      if (!voicePushToTalkActive) {
        return;
      }
      setVoicePushToTalkActive(false);
    }, [voicePushToTalkActive]);

    const handleToggleVoiceMute = useCallback(() => {
      setVoiceMuted((prev) => !prev);
    }, []);

    const postFeedbackEvent = useCallback(
      async (eventName, properties = {}) => {
        try {
          await trackAnalyticsEvent({ eventName, properties });
        } catch (error) {
          console.warn("Analytics tracking failed:", error);
        }

        const feedbackUrl = config?.endpoints?.feedbackUrl;
        const conversationIdValue =
          resolvedConversationId || getSessionValue("conversationId") || "";
        if (!feedbackUrl || !conversationIdValue) return;

        const sid = sessionIdRef.current || refreshSessionId();
        const payload = {
          analyticsId: conversationIdValue,
          entity: config?.analytics?.entity || "conversation",
          eventName,
          properties: {
            ...properties,
            user: {
              email: config?.analytics?.userEmail || config?.user?.email || "",
            },
            sid,
            conversationId: conversationIdValue,
            conversationStartTs: conversationStartTsRef.current,
          },
          uid: config?.analytics?.uid || config?.endpoints?.uid || "",
          ts: new Date().toISOString(),
        };

        try {
          await fetch(feedbackUrl, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              ...(config?.endpoints?.headers || {}),
            },
            body: JSON.stringify(payload),
            mode: "cors",
            credentials: "omit",
          });
        } catch (error) {
          console.error("Feedback request failed:", error);
        }
      },
      [
        config?.analytics?.entity,
        config?.analytics?.uid,
        config?.analytics?.userEmail,
        config?.endpoints?.feedbackUrl,
        config?.endpoints?.headers,
        config?.endpoints?.uid,
        config?.user?.email,
        refreshSessionId,
        resolvedConversationId,
        trackAnalyticsEvent,
      ],
    );

    const mockStreamResponse = useCallback(
      async (prompt, targetFilterKey = currentFilterKey) => {
        const assistant = createAssistantMessage("");
        dispatch(
          addMessage({ filterKey: targetFilterKey, message: assistant }),
        );
        let buffer = "";
        const fakeResponse = `You said: ${prompt}\n\nThis is a mock response in offline mode.\n\nHow else can I help?`;
        for (const chunk of fakeResponse) {
          buffer += chunk;
          dispatch(
            updateMessage({
              messageId: assistant.id,
              patch: { content: buffer },
            }),
          );
          await new Promise((resolve) => setTimeout(resolve, 8));
        }
        if (behaviorConfig.enableSuggestions) {
          dispatch(
            setSuggestions([
              "Can you explain this in more detail?",
              "What are the best practices for this?",
              "How do I implement this solution?",
            ]),
          );
        }
        trackAnalyticsEvent({
          properties: { role: "assistant", messageId: assistant.id },
        });
        refreshSuggestions();
      },
      [
        behaviorConfig.enableSuggestions,
        currentFilterKey,
        dispatch,
        refreshSuggestions,
        trackAnalyticsEvent,
      ],
    );

    const handleIncoming = useIncomingMessages({
      dispatch,
      currentFilterKey,
      refreshSuggestions,
      autoScrollIfAllowed,
      text,
      messagesRef,
      onConversationEnd: handleConversationEnd,
      onLiveAgentTransfer: (payload) => {
        const liveAgentPayload =
          payload?.data &&
          typeof payload.data === "object" &&
          !Array.isArray(payload.data)
            ? payload.data
            : payload;
        const resolvedAccessToken =
          liveAgentPayload?.accessToken ||
          liveAgentPayload?.access_token ||
          liveAgentPayload?.token ||
          liveAgentPayload?.sfLiveAgentToken ||
          liveAgentPayload?.Token;
        const resolvedUserId =
          liveAgentPayload?.userId ||
          liveAgentPayload?.user_id ||
          liveAgentPayload?.userID;
        setLiveAgentSession((prev) => ({
          ...prev,
          active: true,
          platform: liveAgentPayload?.platform || prev.platform || "salesforce",
          token: resolvedAccessToken || prev.token,
          accessToken: resolvedAccessToken || prev.accessToken,
          orgDetails:
            liveAgentPayload?.sfOrgData ||
            liveAgentPayload?.sfOrgDetails ||
            prev.orgDetails,
          conversationId:
            liveAgentPayload?.conversationId ||
            liveAgentPayload?.liveAgentConversationId ||
            prev.conversationId ||
            resolvedConversationId,
          userId: resolvedUserId || prev.userId,
          liveAgentUserId:
            liveAgentPayload?.liveAgentUserId ||
            prev.liveAgentUserId ||
            liveAgentPayload?.conversationId ||
            prev.conversationId ||
            resolvedConversationId,
          agentName: liveAgentPayload?.agentName || prev.agentName,
          agentAvatarUrl:
            liveAgentPayload?.agentAvatarUrl || prev.agentAvatarUrl,
        }));
      },
    });

    const {
      connectionStatus,
      typing,
      send,
      isMock,
      resetConnection,
      setTyping,
    } = useWebSocket(
      config.endpoints?.uid,
      config.endpoints?.wsUrl,
      config.endpoints?.headers,
      config.reconnect,
      handleIncoming,
    );

    useEffect(() => {
      if (liveAgentSession.active) {
        dispatch(setThinking(false));
      }
    }, [dispatch, liveAgentSession.active]);

    const handleEndLiveAgent = useCallback(() => {
      if (!liveAgentSession.active) return;
      const payload = {
        type: "end_live_agent",
        uid: config.endpoints?.uid,
        ses: sessionIdRef.current,
        conversationId: liveAgentSession.conversationId,
        liveAgentHandover: JSON.stringify({
          liveAgentTransfer: true,
          platform: liveAgentSession.platform || "salesforce",
          endLiveChat: true,
          conversationId: liveAgentSession.conversationId,
          userId: liveAgentSession.userId,
          liveAgentUserId: liveAgentSession.liveAgentUserId,
          accessToken:
            liveAgentSession.accessToken || liveAgentSession.token || "",
          orgId: liveAgentSession.orgDetails?.orgId,
          instanceUrl: liveAgentSession.orgDetails?.instanceUrl,
        }),
      };
      const sent = send(JSON.stringify(payload));
      if (sent !== false) {
        setLiveAgentSession((prev) => ({ ...prev, active: false }));
        setToast("Returned to assistant.");
      }
    }, [config.endpoints?.uid, liveAgentSession, send]);

    useLiveAgentStream({
      start:
        liveAgentSession.active && liveAgentSession.platform === "salesforce",
      apiBase: config?.endpoints?.apiUrl,
      token: liveAgentSession.token,
      orgDetails: liveAgentSession.orgDetails,
      onTyping: (isTyping) => setTyping(isTyping),
      onMessage: (payload) => {
        const messageId = payload?.messageId || payload?.id;
        const content =
          payload?.message ||
          payload?.content ||
          payload?.data ||
          payload?.text ||
          "";
        const assistantMessage = {
          ...createAssistantMessage(content || ""),
          messageId,
          liveAgent: true,
          agentName: payload?.agentName || liveAgentSession.agentName,
          agentAvatarUrl:
            payload?.agentAvatarUrl || liveAgentSession.agentAvatarUrl,
        };
        if (!open) {
          setUnreadLiveAgent((prev) => prev + 1);
        }
        dispatch(
          addMessage({
            filterKey: currentFilterKey,
            message: assistantMessage,
          }),
        );
      },
      onStreamEnd: () =>
        setLiveAgentSession((prev) => ({
          ...prev,
          active: false,
        })),
    });

    useEffect(() => {
      if (scrollRef.current) {
        scrollToBottom({ behavior: "smooth", offset: 100 });
      }
    }, [thinking, scrollToBottom]);

    const clearChat = useCallback(() => {
      const isResponseActive = thinking || sending || typing;
      if (isResponseActive) {
        const warningMessage =
          text?.activeResponseWarning ||
          "A response is still being generated. Clearing now will reset the current reply. Continue?";
        const proceed =
          typeof window === "undefined" ? true : window.confirm(warningMessage);
        if (!proceed) {
          return;
        }
        resetConnection();
        dispatch(setThinking(false));
        dispatch(setSending(false));
        setTyping(false);
        dispatch(setSuggestions(behaviorConfig.suggestions || []));
        dispatch(setLoadingSuggestions(false));
      }
      const welcomeMessages = [];
      dispatch(setMessages(welcomeMessages));
      dispatch(
        setMessagesByFilter(
          welcomeMessages.length ? { all: welcomeMessages } : {},
        ),
      );
      setTyping(false);
      dispatch(setSuggestions(behaviorConfig.suggestions || []));
      dispatch(setLoadingSuggestions(false));
      clearSessionValue("UserSession");
      clearSessionValue(sessionStorageKey);
      clearAttachments();
      resetAnalyticsSession();
      const hadConversation = conversationStartedRef.current;
      setConversationFeedback(null);
      setConversationFeedbackError("");
      setConversationFeedbackPending(false);
      if (hadConversation) {
        trackAnalyticsEvent({
          eventName: "conversation_end",
          properties: {
            conversationEnded: true,
            reason: "user_reset",
          },
          sessionId: refreshSessionId(),
        });
      }
      conversationStartedRef.current = false;
      refreshSessionId();
      regenerateConversationId();
      fetchCapabilities(true);
      setLiveAgentSession({
        active: false,
        platform: "",
        token: "",
        accessToken: "",
        orgDetails: {},
        conversationId: "",
        userId: "",
        liveAgentUserId: "",
        agentName: "",
        agentAvatarUrl: "",
      });
    }, [
      behaviorConfig.suggestions,
      clearAttachments,
      dispatch,
      fetchCapabilities,
      regenerateConversationId,
      resetAnalyticsSession,
      resetConnection,
      sending,
      thinking,
      typing,
      text?.activeResponseWarning,
      setTyping,
      refreshSessionId,
      sessionStorageKey,
      trackAnalyticsEvent,
    ]);

    const sendMessage = useCallback(
      async (value, overrideFilters) => {
        const trimmed = value.trim();
        if (!trimmed && !hasAttachments) return;

        let activeFilters = Array.isArray(overrideFilters)
          ? overrideFilters
          : selectedFilters;

        console.log("[chatbot] sendMessage filters", {
          overrideFilters,
          selectedFilters,
          resolvedFilters: activeFilters,
          configFilters,
          aggregation:
            typeof window !== "undefined"
              ? window.searchunify?.aggregations?.filter
              : null,
          trackedAggregation: aggregationFilterKey,
        });

        const activeFilterKeyDerived = deriveFilterKey(activeFilters);

        dispatch(setSending(true));
        dispatch(setThinking(true));
        if (behaviorConfig.enableSuggestions) {
          dispatch(setLoadingSuggestions(true));
        }

        const sessionId = refreshSessionId();

        setIsScrollLocked(false);
        scrollToBottom({ behavior: "smooth", offset: 100 });

        const combinedContent = buildAttachmentContent(trimmed);

        const userMessage = createUserMessage({
          content: value,
          files: getFilesPayload(),
          images: getImagesPayload(),
        });

        dispatch(
          addMessage({
            filterKey: activeFilterKeyDerived,
            message: userMessage,
          }),
        );

        const optimisticMap = {
          ...messagesByFilter,
          [activeFilterKeyDerived]: [
            ...(messagesByFilter[activeFilterKeyDerived] || []),
            userMessage,
          ],
        };
        setIsScrollLocked(false);
        scrollToBottom({ behavior: "smooth", offset: 100 });

        if (!conversationStartedRef.current) {
          trackAnalyticsEvent({
            eventName: "conversation_start",
            properties: {
              role: "user",
              messageId: userMessage.id,
            },
            sessionId,
          });
          conversationStartedRef.current = true;
        }

        try {
          const userSessionId = ensureUserSession();
          if (config.isOffline || isMock) {
            await mockStreamResponse(combinedContent, []);
          } else {
            const additionalMetadata = [];
            const history = buildHistoryTuples(
              optimisticMap,
              activeFilters,
              sessionStorageKey,
            );
            const payload = buildChatPayload({
              content: combinedContent,
              history,
              config,
              conversationId: resolvedConversationId,
              selectedFilters: activeFilters,
              userSessionId,
              sessionId,
              liveAgentSession,
              additionalMetadata,
            });
            console.log("[chatbot] outbound payload filters", {
              selectedFilters: activeFilters,
              filterKeyDerived: activeFilterKeyDerived,
            });
            const sent = send(payload);
            if (!sent) {
              throw new Error("Socket send failed");
            }
          }
        } catch (error) {
          console.error("Send message error:", error);
          const errorMessage = createAssistantMessage(
            text?.connectionErrorText ||
              "Failed to send message. Please try again.",
          );
          dispatch(
            addMessage({
              filterKey: "all",
              message: errorMessage,
            }),
          );
          dispatch(setThinking(false));
          dispatch(setLoadingSuggestions(false));
        } finally {
          setInput("");
          clearAttachments({ keepImagePreviews: true });
          dispatch(setSending(false));
          if (!behaviorConfig.enableSuggestions) {
            dispatch(setLoadingSuggestions(false));
          }
        }
      },
      [
        behaviorConfig.enableSuggestions,
        buildAttachmentContent,
        clearAttachments,
        config,
        configFilters,
        dispatch,
        isMock,
        messagesByFilter,
        mockStreamResponse,
        getFilesPayload,
        getImagesPayload,
        hasAttachments,
        liveAgentSession,
        resolvedConversationId,
        refreshSessionId,
        selectedFilters,
        send,
        sessionStorageKey,
        scrollToBottom,
        setIsScrollLocked,
        text?.connectionErrorText,
        trackAnalyticsEvent,
      ],
    );

    const handleFeedback = useCallback(
      async (messageId, direction) => {
        const target = messages.find(
          (msg) => msg.id === messageId || msg.messageId === messageId,
        );
        if (!target || target.feedbackPending || target.feedback) return;

        dispatch(
          updateMessage({
            messageId,
            patch: { feedbackPending: true, feedbackError: undefined },
          }),
        );

        const userSessionId = ensureUserSession();
        const language =
          typeof navigator !== "undefined" && navigator.language
            ? navigator.language.split("-")[0]
            : "en";

        try {
          await postFeedbackEvent("message_feedback", {
            messageId,
            isFeedbackPositive: direction === "up" ? "true" : "false",
            conversationId: resolvedConversationId,
            rating: direction,
            userSessionId,
            language,
          });
          dispatch(
            updateMessage({
              messageId,
              patch: {
                feedback: direction,
                feedbackPending: false,
                feedbackError: undefined,
              },
            }),
          );
        } catch (error) {
          console.error("Feedback submission failed:", error);
          dispatch(
            updateMessage({
              messageId,
              patch: {
                feedback: undefined,
                feedbackPending: false,
                feedbackError:
                  text?.connectionErrorText ||
                  "Failed to submit feedback. Please try again.",
              },
            }),
          );
        }
      },
      [
        dispatch,
        messages,
        postFeedbackEvent,
        resolvedConversationId,
        text?.connectionErrorText,
      ],
    );

    const handleConversationFeedback = useCallback(
      async (direction) => {
        const normalized = direction === "up" ? "up" : "down";
        setConversationFeedbackPending(true);
        setConversationFeedbackError("");
        try {
          await postFeedbackEvent("conversation_feedback", {
            isFeedbackPositive: normalized === "up" ? "true" : "false",
            rating: normalized,
          });
          setConversationFeedback(normalized);
        } catch (error) {
          console.error("Conversation feedback submission failed:", error);
          setConversationFeedbackError(
            text?.connectionErrorText ||
              "Failed to submit feedback. Please try again.",
          );
        } finally {
          setConversationFeedbackPending(false);
        }
      },
      [postFeedbackEvent, text?.connectionErrorText],
    );

    const handleToggleMode = useCallback(
      (nextMode) => {
        const resolvedMode =
          typeof nextMode === "boolean" ? nextMode : !isSearchMode;
        dispatch(setIsSearchMode(resolvedMode));
      },
      [dispatch, isSearchMode],
    );

    useImperativeHandle(
      ref,
      () => ({
        sendMessage,
      }),
      [sendMessage],
    );

    useEffect(() => {
      autoScrollIfAllowed("smooth");
    }, [autoScrollIfAllowed, messages, thinking, typing]);

    useEffect(() => {
      if (open && !previousOpenRef.current) {
        setIsScrollLocked(false);
        requestAnimationFrame(() => {
          autoScrollIfAllowed("auto", 50, { force: true });
        });
      }
      previousOpenRef.current = open;
    }, [autoScrollIfAllowed, open]);

    const handleSearchEmpty = useCallback(() => {
      // Hard-reset SearchInterface when it reports empty (white screen guard)
      setSearchReloadKey((prev) => prev + 1);
    }, []);

    const handleModalClick = useCallback(
      (event) => {
        if (
          event.target === event.currentTarget &&
          behaviorConfig.closeOnOutsideClick
        ) {
          dispatch(setOpen(false));
        }
      },
      [behaviorConfig.closeOnOutsideClick, dispatch],
    );

    if (!isHydrated) {
      return null;
    }

    const positionClass =
      behaviorConfig.position === "bottom-left" ? "left-4" : "right-4";

    const cssVariables = buildCssVariables(theme, layout);
    const statusMeta = resolveStatusMeta(config, connectionStatus, text);
    const hasAssistantReply = messages.some(
      (msg) => msg.role === "assistant" && !!msg.content,
    );
    const hasUserMessage = messages.some((msg) => msg.role === "user");
    const showConversationFeedback =
      behavior?.showFeedback &&
      hasAssistantReply &&
      hasUserMessage &&
      !thinking &&
      !sending &&
      !typing &&
      !conversationFeedbackPending &&
      conversationFeedback == null;

    return (
      <div
        className="su-chatbot"
        style={{
          ...cssVariables,
          fontFamily: "var(--font-family)",
          fontSize: "var(--font-size)",
          fontWeight: "var(--font-weight)",
          lineHeight: "var(--line-height)",
        }}
      >
        <ChatLauncherButton
          visible={!open && brand?.showFloatingButton}
          brand={brand}
          text={text}
          statusMeta={statusMeta}
          positionClass={positionClass}
          onToggle={() => dispatch(setOpen(!open))}
          open={open}
          unreadCount={unreadLiveAgent}
          embed={brand.embed}
        />

        {open ? (
          <Suspense fallback={null}>
            <ChatModal
              open={open}
              brand={brand}
              theme={theme}
              text={text}
              statusMeta={statusMeta}
              handleModalClick={handleModalClick}
              onClose={() => dispatch(setOpen(false))}
              clearChat={clearChat}
              filters={filters}
              selectedFilters={selectedFilters}
              onSelectFilters={(next) => dispatch(setSelectedFilters(next))}
              isSearchMode={isSearchMode}
              onToggleMode={handleToggleMode}
              config={config}
              handleSearchEmpty={handleSearchEmpty}
              messages={messages}
              behavior={behavior}
              typing={typing}
              thinking={thinking}
              sending={sending}
              onFeedback={handleFeedback}
              scrollRef={scrollRef}
              suggestions={suggestions}
              loadingSuggestions={loadingSuggestions}
              onSuggestionClick={sendMessage}
              behaviorConfig={behaviorConfig}
              input={input}
              onInputChange={setInput}
              onSend={sendMessage}
              voiceEnabled={open}
              voiceStatus={voiceStatus}
              voiceError={voiceError}
              voiceMuted={voiceMuted}
              onToggleVoiceMute={handleToggleVoiceMute}
              pushToTalkActive={voicePushToTalkActive}
              onPushToTalkStart={handlePushToTalkStart}
              onPushToTalkEnd={handlePushToTalkEnd}
              pendingFiles={pendingFiles}
              pendingImages={pendingImages}
              processingFiles={processingFiles}
              removePendingFile={removePendingFile}
              removePendingImage={removePendingImage}
              attachFiles={attachFiles}
              attachImages={attachImages}
              connectionStatus={connectionStatus}
              isMock={isMock || config.isOffline}
              searchReloadKey={searchReloadKey}
              showConversationFeedback={showConversationFeedback}
              conversationFeedback={conversationFeedback}
              conversationFeedbackPending={conversationFeedbackPending}
              conversationFeedbackError={conversationFeedbackError}
              onConversationFeedback={handleConversationFeedback}
              liveAgentActive={liveAgentSession.active}
              liveAgentSession={liveAgentSession}
              toast={toast}
              onCloseToast={() => setToast("")}
              onEndLiveAgent={handleEndLiveAgent}
            />
          </Suspense>
        ) : null}
        {open ? (
          // <Suspense fallback={null}>
          //   <GPTRealtimePanel
          //     enabled={open}
          //     hideUI
          //     muted={voiceMuted}
          //     onStatusChange={handleVoiceStatusChange}
          //     onAssistantTranscript={handleVoiceAssistantTranscript}
          //     onAssistantTranscriptDelta={handleVoiceAssistantDelta}
          //     onAssistantTranscriptDone={handleVoiceAssistantDone}
          //     onUserTranscript={handleVoiceUserTranscript}
          //     onError={handleVoiceError}
          //     pushToTalkActive={voicePushToTalkActive}
          //     config={config}
          //   />
          // </Suspense>
          <></>
        ) : null}
      </div>
    );
  },
);
