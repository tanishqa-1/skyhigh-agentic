import React from "react";
import { Bot, Trash2, Volume2, VolumeX, X } from "lucide-react";

export const ChatHeader = ({
  brand,
  text,
  onClearChat,
  onClose,
  hasMessages,
  statusText,
  voiceMuted = false,
  onToggleVoiceMute,
  liveAgentActive = false,
  liveAgentSession = {},
}) => {
  const agentName =
    typeof liveAgentSession?.agentName === "string"
      ? liveAgentSession.agentName.trim()
      : "";
  const statusLabel = liveAgentActive
    ? `Live agent${agentName ? ` · ${agentName}` : ""}`
    : statusText || "Assistant ready";
  const statusColor = liveAgentActive
    ? "var(--success-color)"
    : "var(--connected-color)";
  const actionButtonStyle = {
    border: `1px solid var(--border-color)`,
    backgroundColor: "var(--background-color)",
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.08)",
  };

  return (
    <div
      className="flex items-start gap-3 border-b"
      style={{
        backgroundColor: "var(--header-bg)",
        borderColor: "var(--header-border)",
        padding: "10px 12px",
        borderTopLeftRadius: "var(--modal-radius)",
        borderTopRightRadius: "var(--modal-radius)",
      }}
    >
      {brand?.useOnlyLogoInHeader ? (
        <div className="flex shrink-0 items-center justify-center">
          <img
            src={brand.fullLogoUrl}
            alt={brand.name || "Assistant"}
            style={{ height: "32px" }}
          />
        </div>
      ) : (
        <div
          className="flex shrink-0 items-center justify-center rounded-full"
          style={{
            width: "34px",
            height: "34px",
            border: `1px solid var(--border-color)`,
            backgroundColor: "var(--background-color)",
          }}
        >
          {brand?.logoUrl ? (
            <img
              src={brand.logoUrl}
              alt={brand.name || "Assistant"}
              style={{ width: "20px", height: "20px" }}
            />
          ) : (
            <Bot
              className="w-4 h-4"
              style={{ color: "var(--muted-foreground)" }}
              aria-hidden="true"
            />
          )}
        </div>
      )}

      {!brand?.useOnlyLogoInHeader ? (
        <div className="min-w-0 flex-1 pt-[1px]">
          <h2
            className="truncate text-sm font-semibold leading-tight"
            style={{ color: "var(--header-text)" }}
          >
            {brand?.name || "Assistant"}
          </h2>
          <div className="mt-1 flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-flex h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: statusColor }}
            />
            <p
              className="truncate text-[11px] leading-tight"
              style={{ color: statusColor }}
              title={statusLabel}
            >
              {statusLabel}
            </p>
          </div>
        </div>
      ) : (
        <div className="min-w-0 flex-1 pt-[1px]">
          {brand?.companyName && (
            <div
              className="truncate text-xs font-medium"
              style={{ color: "var(--header-text)" }}
            >
              {brand.companyName}
            </div>
          )}
          <div className="mt-1 flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-flex h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: statusColor }}
            />
            <p
              className="truncate text-[11px] leading-tight"
              style={{ color: statusColor }}
              title={statusLabel}
            >
              {statusLabel}
            </p>
          </div>
        </div>
      )}

      <div className="flex shrink-0 items-center gap-2">
        {/* <button
          className="inline-flex h-8 w-8 items-center justify-center rounded-md transition-all hover:-translate-y-px hover:opacity-90"
          style={{
            color: voiceMuted
              ? "var(--destructive-color)"
              : "var(--foreground-color)",
            ...actionButtonStyle,
          }}
          onClick={onToggleVoiceMute}
          aria-label={voiceMuted ? "Unmute assistant audio" : "Mute assistant audio"}
          title={voiceMuted ? "Unmute audio" : "Mute audio"}
          disabled={typeof onToggleVoiceMute !== "function"}
        >
          {voiceMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button> */}
        {hasMessages && (
          <button
            className="inline-flex h-8 w-8 items-center justify-center rounded-md transition-all hover:-translate-y-px hover:opacity-90"
            style={{
              color: "var(--destructive-color)",
              ...actionButtonStyle,
            }}
            onClick={onClearChat}
            aria-label={text?.clearChatLabel || "Clear chat"}
            title={text?.clearChatText || "Clear chat"}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
        <button
          className="inline-flex h-8 w-8 items-center justify-center rounded-md transition-all hover:-translate-y-px hover:opacity-90"
          style={{
            color: "var(--foreground-color)",
            ...actionButtonStyle,
          }}
          onClick={onClose}
          aria-label={text?.closeChatLabel || "Close chat"}
          title={text?.closeChatText || "Close"}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
