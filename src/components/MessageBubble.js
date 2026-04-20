import React, {
  useCallback,
  useMemo,
  useState,
  memo,
  useRef,
  lazy,
  Suspense,
} from "react";
import { Bot, CopyIcon, CopySlashIcon, CopyXIcon } from "lucide-react";
import { cn } from "../utilities/cn";
import { IoCopyOutline } from "react-icons/io5";
import { Tooltip } from "react-tooltip";
import { GoThumbsdown } from "react-icons/go";
import { GoThumbsup } from "react-icons/go";
import { RiLoopRightLine } from "react-icons/ri";
import { formatBytes } from "../utilities/format";

const MarkdownRenderer = lazy(() =>
  import("./MarkdownRenderer").then((mod) => ({
    default: mod.MarkdownRenderer,
  })),
);

export const MessageBubble = memo(
  ({
    msg,
    brand,
    theme,
    text,
    behavior,
    onFeedback,
    isWelcomeMessage,
    onFeedbackInteractionChange,
  }) => {
    const isUser = msg.role === "user";
    const showTimestamp = behavior?.showTimestamps ?? false;
    const showAvatars = behavior?.showAvatars ?? true;
    const showUserAvatar = behavior?.showUserAvatar ?? true;
    const showAssistantAvatar = behavior?.showAssistantAvatar ?? true;
    const [showAllSources, setShowAllSources] = useState(false);
    const bubbleContentRef = useRef(null);
    const messageIdentifier = msg.id || msg.messageId;
    const isLiveAgent =
      !isUser &&
      Boolean(
        msg.liveAgent ||
        msg.agentName ||
        msg.agentAvatarUrl ||
        msg.platform === "zendesk" ||
        msg.platform === "salesforce",
      );
    const isVoiceAssistantTurn =
      !isUser && String(msg.inputMode || "").toLowerCase() === "voice";
    const agentName =
      typeof msg.agentName === "string" ? msg.agentName.trim() : "";
    const liveAgentLabel = agentName
      ? `Live agent - ${agentName}`
      : "Live agent";
    const assistantAvatarUrl = isLiveAgent
      ? msg.agentAvatarUrl
      : brand?.assistantAvatarUrl;
    const assistantAltText = isLiveAgent
      ? agentName || "Live agent"
      : brand?.name || "Assistant";
    const liveAgentInitial = agentName ? agentName[0]?.toUpperCase() : "LA";

    const formattedTime = useMemo(() => {
      if (!showTimestamp || !msg.createdAt) return null;

      const date = new Date(msg.createdAt);

      // Format: Jan 23, 2025 - 10:30 PM
      const month = date.toLocaleString("en-US", { month: "short" });
      const day = date.toLocaleString("en-US", { day: "2-digit" });
      const year = date.getFullYear();

      const time = date.toLocaleString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

      return `${month} ${day}, ${time}`;
    }, [showTimestamp, msg.createdAt]);

    const bubbleStyle = useMemo(
      () => ({
        backgroundColor: isUser
          ? "var(--user-bubble-color)"
          : isLiveAgent
            ? "var(--muted-color)"
            : "var(--assistant-bubble-color)",
        color: isUser
          ? "var(--user-bubble-text)"
          : "var(--assistant-bubble-text)",
        borderRadius: "var(--chat-bubble-radius)",
        boxShadow: "var(--chat-bubble-shadow)",
        padding: "6px 14px",
        border: isLiveAgent
          ? "1px solid var(--border-color)"
          : "1px solid transparent",
        borderLeft: isLiveAgent ? "4px solid var(--info-color)" : undefined,
      }),
      [isUser, isLiveAgent],
    );

    const sources = useMemo(
      () => msg.sources?.filter((s) => s?.metadata?.url) || [],
      [msg.sources],
    );

    const renderedContent = useMemo(() => {
      const raw = typeof msg.content === "string" ? msg.content : "";
      if (!raw || sources.length === 0) {
        return raw;
      }

      // Convert bare [n] markers into markdown links: [n](url)
      // Avoid touching existing markdown links like [n](...) via (?!\()
      return raw.replace(/\[(\d+)\](?!\()/g, (match, numberRaw) => {
        const number = Number(numberRaw);
        const url = Number.isFinite(number)
          ? sources?.[number - 1]?.metadata?.url
          : "";
        if (!url) {
          return match;
        }
        return `[${number}](${url})`;
      });
    }, [msg.content, sources]);

    const CopyButton = memo(({ text, small }) => {
      const [copied, setCopied] = useState(false);
      const handleCopy = useCallback(async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        } catch (err) {
          console.error("Copy failed:", err);
        }
      }, [text]);

      return (
        <button
          onClick={handleCopy}
          className={cn(
            "transition-colors border rounded-md hover:opacity-80",
            small ? "px-1 py-1 text-xs" : "px-3 py-1 text-sm",
          )}
          style={{
            backgroundColor: copied
              ? "var(--primary-color)"
              : "var(--background-color)",
            color: copied
              ? "var(--primary-foreground)"
              : "var(--foreground-color)",
            borderColor: "var(--border-color)",
            borderRadius: "var(--border-radius)",
          }}
        >
          {copied ? "Copied!" : <IoCopyOutline />}
        </button>
      );
    });
    CopyButton.displayName = "CopyButton";

    return (
      <div
        className={cn(
          "message-bubble-parent flex w-full items-start mt-2",
          isUser ? "justify-end su_user_input" : "justify-start",
        )}
        style={{ gap: "var(--message-spacing)" }}
      >
        {/* Assistant Avatar */}
        {!isUser && showAvatars && showAssistantAvatar && (
          <div
            className="flex items-center justify-center rounded-full"
            style={{
              width: 32,
              height: 32,
              backgroundColor: "var(--muted-color)",
              border: isLiveAgent ? "1px solid var(--info-color)" : "none",
            }}
          >
            {assistantAvatarUrl ? (
              <img
                src={assistantAvatarUrl}
                alt={assistantAltText}
                className="w-6 h-6 rounded-full"
              />
            ) : isLiveAgent ? (
              <span
                className="text-xs font-semibold"
                style={{ color: "var(--info-color)" }}
              >
                {liveAgentInitial}
              </span>
            ) : (
              <Bot
                className="w-6 h-6"
                style={{ color: "var(--muted-foreground)" }}
              />
            )}
          </div>
        )}

        {/* Message Bubble */}
        <div
          className="flex flex-col max-w-[85%] assistant-bubble"
          style={{ maxWidth: "85%" }}
          ref={bubbleContentRef}
        >
          <div className="text-xs leading-relaxed" style={bubbleStyle}>
            {/* Sources */}
            {isLiveAgent && (
              <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide">
                <span
                  className="inline-flex size-2 rounded-full"
                  style={{ backgroundColor: "var(--info-color)" }}
                />
                <span style={{ color: "var(--muted-foreground)" }}>
                  {liveAgentLabel}
                </span>
              </div>
            )}

            {isVoiceAssistantTurn && (
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                  style={{
                    borderColor: "var(--border-color)",
                    backgroundColor: "var(--muted-color)",
                    color: "var(--muted-foreground)",
                  }}
                >
                  Voice
                </span>
                {msg.voiceInputText ? (
                  <span
                    className="truncate text-[11px]"
                    style={{ color: "var(--muted-foreground)" }}
                    title={msg.voiceInputText}
                  >
                    You said: {msg.voiceInputText}
                  </span>
                ) : null}
              </div>
            )}

            {!isWelcomeMessage && sources.length > 0 && (
              <div
                className="my-2 p-2 rounded-lg border"
                style={{
                  borderColor: "var(--border-color)",
                  background: "#F4F4F4",
                }}
              >
                <div className="flex items-center justify-between gap-2 my-2">
                  <div
                    className="flex items-center gap-2 text-[11px] uppercase tracking-wide font-semibold"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    <span
                      className="inline-flex size-2 rounded-full"
                      style={{ backgroundColor: "var(--primary-color)" }}
                    />
                    <span>Sources</span>
                  </div>
                  {sources.length > 3 && (
                    <button
                      onClick={() => setShowAllSources(!showAllSources)}
                      className="text-[11px] px-3 py-1 rounded-full border transition-all hover:opacity-90"
                      style={{
                        color: "var(--foreground-color)",
                        borderColor: "var(--border-color)",
                        backgroundColor: "var(--background-color)",
                      }}
                    >
                      {showAllSources
                        ? "Show less"
                        : `+${sources.length - 3} more`}
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <div
                    className={`flex gap-2 ${
                      showAllSources
                        ? "flex-wrap sm:flex-nowrap"
                        : "flex-nowrap"
                    } snap-x snap-mandatory pb-2`}
                  >
                    {sources
                      .slice(0, showAllSources ? undefined : 3)
                      .map((s, i) => {
                        const href = s.metadata.url;
                        let hostLabel = href;
                        let faviconUrl = "";
                        let pathLabel = "";

                        try {
                          const parsed = new URL(href);
                          hostLabel = s.metadata.title || parsed.hostname;
                          pathLabel =
                            parsed.pathname.replace(/^\//, "") ||
                            parsed.hostname;
                          faviconUrl = `https://www.google.com/s2/favicons?domain=${parsed.origin}`;
                        } catch (error) {
                          hostLabel = s.metadata.title || href;
                          pathLabel = href;
                        }

                        const initial =
                          (hostLabel && hostLabel[0]?.toUpperCase()) || "•";

                        return (
                          <a
                            key={`${href}-${i}`}
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            className="group flex-shrink-0 w-[200px] flex items-start gap-2 p-2 rounded-lg border transition-all hover:-translate-y-0.5 hover:shadow-sm snap-start"
                            style={{
                              backgroundColor: "rgba(0,0,0,0.03)",
                              borderColor: "var(--border-color)",
                              borderRadius: "var(--border-radius)",
                            }}
                          >
                            <div
                              className="rounded-md flex items-center justify-center text-xs font-semibold flex-shrink-0"
                              style={{
                                backgroundColor: "rgba(25,229,127,0.15)",
                                color: "var(--foreground-color)",
                                overflow: "hidden",
                              }}
                            >
                              {faviconUrl ? (
                                <img
                                  src={faviconUrl}
                                  alt=""
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                initial
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div
                                className="text-xs font-semibold truncate"
                                style={{ color: "var(--foreground-color)" }}
                              >
                                {hostLabel}
                              </div>
                              <div
                                className="text-xs truncate"
                                style={{ color: "var(--muted-foreground)" }}
                              >
                                {pathLabel}
                              </div>
                            </div>

                            <span
                              className="text-[11px] font-medium opacity-70 group-hover:opacity-100 transition flex items-center gap-1"
                              style={{ color: "var(--foreground-color)" }}
                            >
                              Open ↗
                            </span>
                          </a>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* Content */}
            <Suspense
              fallback={
                <div className="whitespace-pre-wrap break-words">
                  {renderedContent}
                </div>
              }
            >
              <MarkdownRenderer content={renderedContent} />
            </Suspense>

            {/* Images */}
            {!!msg.images?.length && (
              <div className="mt-2 flex flex-wrap gap-2">
                {msg.images
                  .filter((img) => img?.image_url?.url)
                  .map((img, i) => (
                    <img
                      key={i}
                      src={img.image_url.url}
                      alt={`Uploaded ${i + 1}`}
                      className="rounded-md max-w-xs border max-h-[200px]"
                      style={{
                        borderColor: "var(--border-color)",
                        borderRadius: "var(--border-radius)",
                      }}
                    />
                  ))}
              </div>
            )}

            {/* Files */}
            {!!msg.files?.length && (
              <div className="mt-2 flex flex-wrap gap-2">
                {msg.files.map((f, i) => (
                  <a
                    key={i}
                    href={f.url || "#"}
                    target={f.url ? "_blank" : undefined}
                    rel={f.url ? "noreferrer" : undefined}
                    className="inline-flex items-center gap-2 px-3 py-1 text-xs border rounded-md"
                    style={{
                      backgroundColor: "var(--background-color)",
                      borderColor: "var(--border-color)",
                      borderRadius: "var(--border-radius)",
                    }}
                  >
                    <span className="truncate max-w-[160px]">{f.name}</span>
                    {typeof f.size === "number" && (
                      <span style={{ color: "var(--muted-foreground)" }}>
                        ({formatBytes(f.size)})
                      </span>
                    )}
                  </a>
                ))}
              </div>
            )}

            {/* Feedback */}

            {onFeedback && !isUser && !isWelcomeMessage && (
              <div
                className="mt-1 flex items-center gap-2"
                onMouseEnter={() => onFeedbackInteractionChange?.(true)}
                onMouseLeave={() => onFeedbackInteractionChange?.(false)}
              >
                {" "}
                {!isUser && <CopyButton text={msg.content} />}
                {["up", "down"].map((dir) => {
                  const isActive = msg.feedback === dir;
                  const isDisabled =
                    msg.feedbackPending || Boolean(msg.feedback);
                  return (
                    <button
                      key={dir}
                      onClick={() =>
                        messageIdentifier && onFeedback(messageIdentifier, dir)
                      }
                      disabled={isDisabled}
                      className={cn(
                        `px-3 py-1 text-sm border rounded-md transition-colors tool-${dir}`,
                        isDisabled && "opacity-70 cursor-not-allowed",
                      )}
                      style={{
                        backgroundColor: isActive
                          ? dir === "down"
                            ? "red"
                            : "var(--primary-color)"
                          : "var(--background-color)",
                        color: isActive
                          ? "var(--primary-foreground)"
                          : dir === "down"
                            ? "red"
                            : "var(--foreground-color)",
                        borderColor: "var(--border-color)",
                        borderRadius: "var(--border-radius)",
                      }}
                    >
                      {dir === "up" ? <GoThumbsup /> : <GoThumbsdown />}
                    </button>
                  );
                })}
                {!isUser && (
                  <button
                    onClick={() => {}}
                    className={cn(
                      "regenerate hidden transition-colors border rounded-md hover:opacity-80 px-3 py-1 text-xs",
                    )}
                    style={{
                      borderColor: "var(--border-color)",
                      borderRadius: "var(--border-radius)",
                      backgroundColor: "var(--background-color)",
                      color: "var(--foreground-color)",
                    }}
                  >
                    <RiLoopRightLine />
                  </button>
                )}
                <Tooltip anchorSelect=".tool-up" place="top">
                  {text?.thumbsUpLabel || "Good Response"}
                </Tooltip>
                <Tooltip anchorSelect=".tool-down" place="top">
                  {text?.thumbsDownLabel || "Bad Response"}
                </Tooltip>
                <Tooltip anchorSelect=".regenerate" place="top">
                  {text?.regenerateLabel || "Regenerate"}
                </Tooltip>
                {msg.feedbackPending && (
                  <span
                    className="text-xs"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    {text?.sendingFeedbackText || "Submitting feedback…"}
                  </span>
                )}
                {msg.feedback && !msg.feedbackPending && !msg.feedbackError && (
                  <span
                    className="text-xs"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    {text?.feedbackThankYou ||
                      "Thanks — your feedback helps improve the docs."}
                  </span>
                )}
                {msg.feedbackError && (
                  <span
                    className="text-xs"
                    style={{ color: "var(--destructive-color)" }}
                  >
                    {msg.feedbackError}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Timestamp */}
          {showTimestamp && (
            <div
              className="text-xs mt-1 px-3"
              style={{
                color: "var(--muted-foreground)",
                textAlign: isUser ? "right" : "left",
              }}
            >
              {formattedTime}
            </div>
          )}
        </div>

        {/* User Avatar */}
        {isUser && showAvatars && showUserAvatar ? (
          <div
            className="flex items-center justify-center rounded-full"
            style={{
              width: 32,
              height: 32,
              backgroundColor: "var(--muted-color)",
            }}
          >
            {brand?.userAvatarUrl ? (
              <img
                src={brand.userAvatarUrl}
                alt="You"
                className="w-6 h-6 rounded-full"
              />
            ) : (
              <span
                className="text-xs font-medium"
                style={{ color: "var(--muted-foreground)" }}
              >
                You
              </span>
            )}
          </div>
        ) : (
          <span></span>
        )}
      </div>
    );
  },
);
MessageBubble.displayName = "MessageBubble";
