import React from "react";
import { Bot } from "lucide-react";
import { cn } from "../../utilities/cn";

export const ChatLauncherButton = ({
  visible,
  brand,
  text,
  statusMeta,
  positionClass,
  onToggle,
  open,
  unreadCount = 0,
}) => {
  if (!visible) return null;

  return (
    <button
      className={cn(
        "fixed z-50 inline-flex items-center gap-2 rounded-full shadow-lg hover:opacity-90 focus:outline-none transition-all duration-[var(--animation-duration)]",
        positionClass,
      )}
      style={{
        bottom: "var(--floating-button-offset)",
        backgroundColor: "var(--primary-color)",
        color: "var(--primary-foreground)",
        padding: "12px 16px",
        boxShadow: "var(--button-shadow)",
        borderRadius: "var(--button-radius)",
      }}
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="su-chatbot-modal"
    >
      {brand?.logoUrl ? (
        <img src={brand.logoUrl} alt={brand.name} className="size-5" />
      ) : (
        <Bot className="size-5" />
      )}
      <span className="text-sm font-medium">
        {brand?.name || text?.sendButtonText || "Chat"}
      </span>
      <span
        className="ml-1 size-2 rounded-full"
        style={{ backgroundColor: statusMeta.color }}
        aria-label={statusMeta.label}
      />
      {unreadCount > 0 && !open && (
        <span
          className="ml-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-[var(--primary-color)] shadow-sm"
          aria-label={`${unreadCount} new live agent messages`}
        >
          {unreadCount}
        </span>
      )}
    </button>
  );
};
