import { useCallback, useEffect, useRef } from "react";
import { createAssistantMessage } from "../utilities/chat";
import { addMessage, updateMessage, setThinking } from "../store/chatSlice";

const stringifyPayload = (payload) => {
  if (payload == null) return "";
  if (typeof payload === "string") return payload;
  try {
    return JSON.stringify(payload);
  } catch (error) {
    console.warn("Failed to stringify payload", error);
    return String(payload);
  }
};

const coerceFragment = (raw) => {
  if (raw == null) return "";
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) {
    if (raw.length === 0) return "";
    // LangChain streaming chunks arrive as [role, text]
    if (raw.length >= 2 && typeof raw[1] === "string") {
      return raw[1];
    }
    return raw.map((item) => coerceFragment(item)).join("");
  }
  if (typeof raw === "object") {
    if (typeof raw.responseMessage === "string") return raw.responseMessage;
    if (typeof raw.response_message === "string") return raw.response_message;
    if (typeof raw.content === "string") return raw.content;
    if (typeof raw.text === "string") return raw.text;
    if (Array.isArray(raw.content)) {
      return raw.content.map((item) => coerceFragment(item)).join("");
    }
    if (Array.isArray(raw.delta)) {
      return raw.delta.map((item) => coerceFragment(item)).join("");
    }
  }
  return stringifyPayload(raw);
};

const resolveMessageId = (incoming) =>
  incoming.messageId || incoming.id || incoming.message?.id;

const extractToolResponseMessage = (incoming) => {
  const source =
    incoming?.data ??
    incoming?.message ??
    incoming?.payload ??
    incoming?.content ??
    null;

  if (!source || typeof source !== "object" || Array.isArray(source)) {
    return null;
  }

  const responseMessage =
    source.responseMessage || source.response_message || null;

  if (typeof responseMessage === "string" && responseMessage.trim()) {
    return responseMessage.trim();
  }

  return null;
};

const extractLiveAgentMeta = (incoming) => {
  if (!incoming || typeof incoming !== "object") return null;

  const nested =
    incoming?.data &&
    typeof incoming.data === "object" &&
    !Array.isArray(incoming.data)
      ? incoming.data
      : null;

  const platform = incoming?.platform || nested?.platform;
  const agentName = incoming?.agentName || nested?.agentName;
  const agentAvatarUrl = incoming?.agentAvatarUrl || nested?.agentAvatarUrl;
  const isLiveAgent =
    incoming?.liveAgent === true ||
    platform === "zendesk" ||
    platform === "salesforce";

  if (!isLiveAgent) return null;

  return {
    liveAgent: true,
    platform,
    agentName,
    agentAvatarUrl,
  };
};

export const useIncomingMessages = ({
  dispatch,
  currentFilterKey,
  refreshSuggestions,
  autoScrollIfAllowed,
  text,
  messagesRef,
  onConversationEnd,
  onLiveAgentTransfer,
}) => {
  const incomingHandlerRef = useRef(() => {});

  useEffect(() => {
    const findAssistantTarget = (messages, messageId) => {
      if (messageId) {
        const byId = messages.find(
          (msg) => msg.id === messageId || msg.messageId === messageId,
        );
        if (byId) return byId;
      }
      for (let i = messages.length - 1; i >= 0; i -= 1) {
        if (messages[i].role === "assistant") {
          return messages[i + 2];
        }
      }
      return null;
    };

    const extractFragment = (incoming) => {
      const source =
        incoming.data ??
        incoming.message ??
        incoming.payload ??
        incoming.content ??
        "";
      return coerceFragment(source);
    };

    incomingHandlerRef.current = (incoming) => {
      const messages = messagesRef.current;
      const resolvedId = resolveMessageId(incoming);

      switch (incoming.type) {
        case "messageEnd": {
          dispatch(setThinking(false));

          const terminationReason =
            incoming?.liveAgentTransfer && "liveAgentTransfer";
          const caseCreatedReason =
            !terminationReason && incoming?.caseCreated && "caseCreated";
          const explicitReason =
            !terminationReason &&
            !caseCreatedReason &&
            incoming?.conversationEnded;

          const reason =
            terminationReason || caseCreatedReason || explicitReason || null;

          if (
            incoming?.liveAgentTransfer &&
            typeof onLiveAgentTransfer === "function"
          ) {
            onLiveAgentTransfer(incoming);
          }

          if (reason && typeof onConversationEnd === "function") {
            onConversationEnd(reason);
          }

          refreshSuggestions();
          autoScrollIfAllowed("smooth", 50, { force: true });
          return;
        }

        case "sources": {
          let dupData = null;
          const incomingStr = JSON.stringify(incoming.data);
          // If same as before, skip
          if (incomingStr === dupData) {
            return;
          }

          // Store new snapshot
          dupData = incomingStr;

          const normalizedSources = Array.isArray(incoming.data)
            ? incoming.data.map((source, index) => {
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
            : [];

          const target = findAssistantTarget(messages, resolvedId);

          if (target) {
            dispatch(
              updateMessage({
                messageId: target.id || target.messageId,
                patch: { sources: normalizedSources },
              }),
            );
          } else {
            const placeholder = {
              ...createAssistantMessage(""),
              messageId: resolvedId,
              sources: normalizedSources,
            };
            dispatch(
              addMessage({ filterKey: currentFilterKey, message: placeholder }),
            );
          }

          autoScrollIfAllowed("auto", 50);
          return;
        }

        case "error": {
          const target = findAssistantTarget(messages);
          const fragment = extractFragment(incoming);
          const baseText = text?.connectionErrorText || "Error";
          const content = fragment ? `${baseText}: ${fragment}` : baseText;

          if (target) {
            dispatch(
              updateMessage({
                messageId: target.id || target.messageId,
                patch: { content },
              }),
            );
          } else {
            const errorMessage = createAssistantMessage(content);
            dispatch(
              addMessage({
                filterKey: currentFilterKey,
                message: errorMessage,
              }),
            );
          }

          dispatch(setThinking(false));
          autoScrollIfAllowed("auto", 50);
          return;
        }

        case "thought": {
          const fragment = extractFragment(incoming);
          const target = findAssistantTarget(messages, resolvedId);

          if (target) {
            dispatch(
              updateMessage({
                messageId: target.id || target.messageId,
                patch: {
                  thought: `${target.thought || ""}${fragment}`,
                },
              }),
            );
          } else {
            const assistantMessage = {
              ...createAssistantMessage(""),
              messageId: resolvedId,
              thought: fragment,
            };
            dispatch(
              addMessage({
                filterKey: currentFilterKey,
                message: assistantMessage,
              }),
            );
          }
          autoScrollIfAllowed("auto", 50);
          return;
        }

        case "direction": {
          const fragment = extractFragment(incoming);
          const target = findAssistantTarget(messages, resolvedId);
          if (target) {
            dispatch(
              updateMessage({
                messageId: target.id || target.messageId,
                patch: { direction: fragment },
              }),
            );
          }
          autoScrollIfAllowed("auto", 50);
          return;
        }

        case "liveAgentTransfer": {
          if (typeof onLiveAgentTransfer === "function") {
            onLiveAgentTransfer(incoming);
          }
          return;
        }

        case "message": {
          const toolResponseMessage = extractToolResponseMessage(incoming);
          if (toolResponseMessage) {
            const existing = resolvedId
              ? messages.find(
                  (msg) =>
                    msg.id === resolvedId || msg.messageId === resolvedId,
                )
              : null;

            if (existing?.role === "assistant") {
              dispatch(
                updateMessage({
                  messageId: existing.id || existing.messageId,
                  patch: { content: toolResponseMessage },
                }),
              );
            } else {
              const assistantMessage =
                createAssistantMessage(toolResponseMessage);
              dispatch(
                addMessage({
                  filterKey: currentFilterKey,
                  message: assistantMessage,
                }),
              );
            }

            dispatch(setThinking(false));
            autoScrollIfAllowed("smooth", 50);
            return;
          }

          const fragment = extractFragment(incoming);
          const liveAgentMeta = extractLiveAgentMeta(incoming);

          if (
            incoming?.liveAgentTransfer &&
            typeof onLiveAgentTransfer === "function"
          ) {
            onLiveAgentTransfer(incoming);
          }

          if (resolvedId) {
            const existing = messages.find(
              (msg) => msg.id === resolvedId || msg.messageId === resolvedId,
            );
            if (existing) {
              const patch = {
                content: `${existing.content || ""}${fragment}`,
                ...(liveAgentMeta || {}),
              };
              dispatch(
                updateMessage({
                  messageId: existing.id || existing.messageId,
                  patch,
                }),
              );
              autoScrollIfAllowed("auto", 50);
              return;
            }
          }

          const fallback = messages[messages.length - 1];
          if (!resolvedId && fallback?.role === "assistant") {
            dispatch(
              updateMessage({
                messageId: fallback.id || fallback.messageId,
                patch: {
                  content: `${fallback.content || ""}${fragment}`,
                  ...(liveAgentMeta || {}),
                },
              }),
            );
            autoScrollIfAllowed("auto", 50);
            return;
          }

          const assistantMessage = {
            ...createAssistantMessage(fragment || ""),
            messageId: resolvedId,
            ...(liveAgentMeta || {}),
          };
          dispatch(
            addMessage({
              filterKey: currentFilterKey,
              message: assistantMessage,
            }),
          );
          autoScrollIfAllowed("smooth", 50);
          return;
        }

        default:
          return;
      }
    };
  }, [
    autoScrollIfAllowed,
    currentFilterKey,
    dispatch,
    messagesRef,
    refreshSuggestions,
    text?.connectionErrorText,
    onConversationEnd,
  ]);

  return useCallback((incoming) => {
    incomingHandlerRef.current(incoming);
  }, []);
};
