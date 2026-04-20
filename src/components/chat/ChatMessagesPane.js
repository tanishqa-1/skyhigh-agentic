import React, { useState, useEffect } from "react";
import { MessageBubble } from "../MessageBubble";
import { TypingDots } from "../TypingDots";
import { cn } from "../../utilities/cn";
import {
  ArrowLeftFromLine,
  ArrowRightFromLine,
  Bot,
  UserRound,
} from "lucide-react";
import { FeedbackComponent } from "../FeedbackComponent";

export const ChatMessagesPane = ({
  messages,
  behavior,
  brand,
  theme,
  text,
  typing,
  thinking,
  sending,
  onFeedback,
  scrollRef,
  suggestions,
  loadingSuggestions,
  onSuggestionClick,
  defaultSuggestions = [],
  liveAgentActive = false,
  liveAgentSession = {},
  onFeedbackInteractionChange,
  showConversationFeedback,
  conversationFeedback,
  conversationFeedbackPending,
  conversationFeedbackError,
  onConversationFeedback,
}) => {
  const suggestionsEnabled = !liveAgentActive;
  const hasSuggestions = suggestionsEnabled && suggestions?.length > 0;
  const showSuggestions = hasSuggestions && !typing && !sending && !thinking;
  const shouldShowSuggestionRail =
    suggestionsEnabled &&
    (showSuggestions || (loadingSuggestions && hasSuggestions));
  const showTypingIndicator =
    behavior?.showTypingIndicator &&
    (typing || sending || thinking) &&
    !liveAgentActive;

  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(true);
  const isLiveAgentMessage = (message) =>
    Boolean(
      message?.liveAgent ||
      message?.agentName ||
      message?.agentAvatarUrl ||
      message?.platform === "zendesk" ||
      message?.platform === "salesforce",
    );
  const liveAgentName =
    typeof liveAgentSession?.agentName === "string"
      ? liveAgentSession.agentName.trim()
      : "";
  const liveAgentAvatar = liveAgentSession?.agentAvatarUrl;

  // If there are no suggestions to show, close the rail
  useEffect(() => {
    if (!shouldShowSuggestionRail) {
      setIsSuggestionsOpen(false);
    }
  }, [shouldShowSuggestionRail]);

  const handleToggleSuggestions = () => {
    if (!shouldShowSuggestionRail) return;
    setIsSuggestionsOpen((prev) => !prev);
  };

  return (
    <div className="relative flex h-full min-h-0 overflow-hidden pl-1">
      {/* Main messages column */}
      <div className="flex min-h-0 flex-1 flex-col min-w-0">
        <div
          ref={scrollRef}
          className={cn(
            "flex min-h-0 flex-1 flex-col overflow-y-auto rounded-lg",
          )}
          style={{
            rowGap: "var(--message-spacing)",
            paddingTop: "0.75rem",
            paddingRight: "0.75rem",
            paddingBottom: "4rem",
            background: liveAgentActive
              ? "linear-gradient(180deg, rgba(224,242,254,0.55) 0%, rgba(255,255,255,0.9) 100%)"
              : "linear-gradient(180deg, rgba(248,250,252,0.9) 0%, rgba(255,255,255,0.9) 100%)",
            boxShadow: liveAgentActive
              ? "0 0 0 1px var(--info-color), 0 10px 30px rgba(34,197,235,0.12)"
              : "none",
          }}
        >
          {/* Default suggestions when no messages yet */}
          {suggestionsEnabled &&
            messages.length === 0 &&
            defaultSuggestions.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {defaultSuggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    className="rounded-full border px-3 py-1 text-xs transition-opacity hover:opacity-80"
                    style={{
                      borderColor: "var(--border-color)",
                      backgroundColor: "var(--muted-color)",
                      color: "var(--muted-foreground)",
                      borderRadius: "var(--button-radius)",
                    }}
                    onClick={() => onSuggestionClick(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}

          {/* Messages */}
          {messages.map((message, index) => {
            const messageKey = message.id || message.messageId || index;
            const isLastAssistant =
              message.role === "assistant" && index === messages.length - 1;

            const showFeedback =
              behavior?.showFeedback &&
              message.role === "assistant" &&
              !typing &&
              !(isLastAssistant && thinking);
            const fromLiveAgent = isLiveAgentMessage(message);
            const previousMessage = messages[index - 1];
            const showLiveAgentDivider =
              fromLiveAgent && !isLiveAgentMessage(previousMessage);
            const liveAgentLabel = message.agentName
              ? `Live agent: ${message.agentName}`
              : "Live agent conversation";

            return (
              <React.Fragment key={messageKey}>
                {showLiveAgentDivider && (
                  <div className="my-4 px-2">
                    <div
                      className="flex items-center gap-3 rounded-xl border px-3 py-2 shadow-sm"
                      style={{
                        borderColor: "var(--border-color)",
                        background:
                          "linear-gradient(90deg, rgba(15,118,110,0.08), rgba(15,118,110,0.02))",
                      }}
                    >
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: "var(--background-color)",
                          border: "1px solid var(--border-color)",
                        }}
                        aria-hidden="true"
                      >
                        {message.agentAvatarUrl ? (
                          <img
                            src={message.agentAvatarUrl}
                            alt={message.agentName || "Live agent"}
                            className="h-7 w-7 rounded-full object-cover"
                          />
                        ) : (
                          <UserRound
                            className="h-4 w-4"
                            style={{ color: "var(--info-color)" }}
                          />
                        )}
                      </div>
                      <div className="flex-1">
                        <div
                          className="text-[11px] font-semibold uppercase tracking-wide"
                          style={{ color: "var(--muted-foreground)" }}
                        >
                          Live agent session
                        </div>
                        <div
                          className="text-[12px]"
                          style={{ color: "var(--foreground-color)" }}
                        >
                          {liveAgentLabel}. Expect human response times.
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                <MessageBubble
                  msg={message}
                  brand={brand}
                  theme={theme}
                  text={text}
                  behavior={behavior}
                  onFeedback={showFeedback ? onFeedback : undefined}
                  isWelcomeMessage={index === 0 && !typing && !thinking}
                  onFeedbackInteractionChange={onFeedbackInteractionChange}
                />
              </React.Fragment>
            );
          })}

          {/* {showConversationFeedback && (
            <FeedbackComponent
              value={conversationFeedback}
              pending={conversationFeedbackPending}
              error={conversationFeedbackError}
              onSubmit={onConversationFeedback}
              text={text}
            />
          )} */}

          {/* Typing indicator */}
          {showTypingIndicator && <TypingDots theme={theme} />}
        </div>
      </div>

      {/* Suggestions Rail – flex sibling, shrinks message pane instead of overlaying */}
      {shouldShowSuggestionRail && (
        <aside
          className={cn(
            "flex h-full flex-shrink-0 overflow-hidden transition-[flex-basis] duration-300 ease-out",
            isSuggestionsOpen
              ? "basis-2/5 sm:basis-1/3 md:basis-1/4 lg:basis-2/7"
              : "basis-0",
          )}
        >
          <div
            className={cn(
              "flex h-full w-full flex-col border bg-[#F4F4F4] p-2 transition-transform duration-300",
              isSuggestionsOpen
                ? "translate-x-0 opacity-100"
                : "translate-x-full opacity-0 pointer-events-none",
            )}
            style={{
              borderColor: "var(--border-color)",
              borderRadius: "var(--border-radius)",
            }}
          >
            {loadingSuggestions ? (
              <div className="flex h-full items-center justify-center">
                <TypingDots type="suggestions" />
              </div>
            ) : (
              showSuggestions && (
                <div className="flex h-full flex-col">
                  {/* Header + internal toggle */}
                  <div className="mb-2 flex items-center justify-between">
                    <div className="ml-1 text-xs font-medium opacity-70">
                      {text?.suggestionsLabel || "Suggested questions"}
                    </div>
                    <button
                      type="button"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border text-[0.7rem] opacity-80 transition hover:opacity-100"
                      style={{
                        borderColor: "var(--border-color)",
                        backgroundColor: "var(--muted-color)",
                        color: "var(--muted-foreground)",
                      }}
                      onClick={handleToggleSuggestions}
                    >
                      <ArrowRightFromLine className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2 px-1 max-h-[60vh]">
                    {suggestions.map((suggestion, index) => (
                      <button
                        key={index}
                        className="w-full rounded-lg border p-2 text-left text-xs transition-all hover:shadow-sm"
                        style={{
                          backgroundColor: "var(--muted-color)",
                          borderColor: "var(--border-color)",
                          color: "var(--foreground-color)",
                        }}
                        onClick={() => onSuggestionClick(suggestion)}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        </aside>
      )}

      {/* Floating toggle so user can reopen rail without it overlaying */}
      {shouldShowSuggestionRail && !isSuggestionsOpen && (
        <button
          type="button"
          onClick={handleToggleSuggestions}
          className="absolute right-1 top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border bg-white text-[0.7rem] shadow opacity-80 transition hover:opacity-100"
          style={{
            borderColor: "var(--border-color)",
          }}
        >
          <ArrowLeftFromLine className="h-3 w-3" />
        </button>
      )}
    </div>
  );
};
