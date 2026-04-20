import React, { useCallback, useEffect, useRef } from "react";
import { Mic, Send } from "lucide-react";
import { cn } from "../../utilities/cn";
import { FileUpload } from "../FileUpload";

export const ChatComposer = ({
  value,
  onChange,
  onSend,
  pendingFiles,
  pendingImages,
  processingFiles,
  removePendingFile,
  removePendingImage,
  attachFiles,
  attachImages,
  behavior,
  theme,
  text,
  sending,
  thinking,
  typing,
  voiceEnabled = false,
  voiceStatus = "idle",
  voiceError = "",
  pushToTalkActive = false,
  onPushToTalkStart,
  onPushToTalkEnd,
}) => {
  const textareaRef = useRef(null);
  const isUploading = processingFiles && processingFiles.length > 0;
  const hasAttachments = pendingFiles.length > 0 || pendingImages.length > 0;

  const handleSubmit = () => {
    if (!sending && !thinking && !isUploading) onSend(value);
  };

  const hasPushToTalkHandlers =
    typeof onPushToTalkStart === "function" &&
    typeof onPushToTalkEnd === "function";
  const canStartPushToTalk =
    voiceStatus === "ready" || voiceStatus === "responding";
  const holdToTalkDisabled =
    !hasPushToTalkHandlers || (!pushToTalkActive && !canStartPushToTalk);

  const startPushToTalk = useCallback(() => {
    if (!hasPushToTalkHandlers || pushToTalkActive) return;
    onPushToTalkStart();
  }, [hasPushToTalkHandlers, onPushToTalkStart, pushToTalkActive]);

  const stopPushToTalk = useCallback(() => {
    if (!hasPushToTalkHandlers) return;
    onPushToTalkEnd();
  }, [hasPushToTalkHandlers, onPushToTalkEnd]);

  const voiceStatusText = (() => {
    if (voiceStatus === "error") return voiceError || "Voice error";
    if (voiceStatus === "connecting") return "Connecting voice… hold to talk";
    if (voiceStatus === "recording") return "Recording… release to send";
    if (voiceStatus === "committing") return "Committing voice turn…";
    if (voiceStatus === "responding") return "Assistant responding…";
    if (voiceStatus === "ready") {
      return pushToTalkActive
        ? "Recording… release to send"
        : "Hold to talk (Space or button)";
    }
    return voiceEnabled ? "Preparing voice…" : "Hold to talk (Space or button)";
  })();

  useEffect(() => {
    if (!textareaRef.current) return;
    const node = textareaRef.current;
    node.style.height = "auto";
    node.style.height = `${node.scrollHeight}px`;
  }, [value]);

  useEffect(() => {
    if (!hasPushToTalkHandlers) return;

    const isEditableTarget = (target) => {
      if (!target || !(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return (
        target.isContentEditable ||
        tag === "textarea" ||
        tag === "input" ||
        tag === "select"
      );
    };

    const onKeyDown = (event) => {
      if (event.code !== "Space") return;
      if (event.repeat) return;
      if (isEditableTarget(event.target)) return;
      event.preventDefault();
      startPushToTalk();
    };

    const onKeyUp = (event) => {
      if (event.code !== "Space") return;
      event.preventDefault();
      stopPushToTalk();
    };

    const onWindowBlur = () => {
      stopPushToTalk();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onWindowBlur);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [hasPushToTalkHandlers, startPushToTalk, stopPushToTalk]);

  return (
    <div
      className="border-t"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        borderColor: "var(--border-color)",
        backgroundColor: "var(--muted-color)",
        padding: "var(--header-padding)",
        borderRadius: "var(--border-radius)",
      }}
    >
      <div className="flex items-end gap-3">
        <div className="relative flex-1">
          <textarea
            ref={textareaRef}
            className="w-full resize-y transition-colors"
            style={{
              minHeight: "var(--input-min-height)",
              maxHeight: "var(--input-max-height)",
              padding: "var(--input-padding)",
              paddingRight: behavior.enableFileUpload ? "80px" : "16px",
              borderRadius: "var(--input-radius)",
              border: `1px solid var(--input-border-color)`,
              backgroundColor: "var(--background-color)",
              color: "var(--foreground-color)",
              fontSize: "var(--font-size)",
              fontFamily: "var(--font-family)",
            }}
            placeholder={behavior.placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            autoFocus={behavior.autoFocus}
            aria-label={text?.messageInputLabel || "Message input"}
          />
          {behavior.enableFileUpload && (
            <FileUpload
              pendingFiles={pendingFiles}
              pendingImages={pendingImages}
              onRemoveFile={removePendingFile}
              onRemoveImage={removePendingImage}
              onAttachFiles={attachFiles}
              onAttachImages={attachImages}
              maxFiles={behavior.maxFiles}
              maxFileSizeMb={behavior.maxFileSizeMb}
              theme={theme}
              text={text}
              processingFiles={processingFiles}
            />
          )}
        </div>
        <div
          className="flex items-center gap-2"
          style={{ marginBottom: hasAttachments ? "90px" : "12px" }}
        >
          {/* <button
            type="button"
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm font-medium shadow-sm transition-all hover:shadow-md focus:outline-none disabled:cursor-not-allowed disabled:opacity-50",
              (voiceStatus === "connecting" ||
                voiceStatus === "committing" ||
                pushToTalkActive) &&
                "animate-pulse",
            )}
            style={{
              backgroundColor: pushToTalkActive
                ? "var(--primary-color)"
                : "var(--background-color)",
              color: pushToTalkActive
                ? "var(--primary-foreground)"
                : "var(--foreground-color)",
              borderColor:
                voiceStatus === "error"
                  ? "var(--destructive-color)"
                  : "var(--border-color)",
              boxShadow: "var(--button-shadow)",
            }}
            onMouseDown={(e) => {
              e.preventDefault();
              startPushToTalk();
            }}
            onMouseUp={stopPushToTalk}
            onMouseLeave={stopPushToTalk}
            onTouchStart={(e) => {
              e.preventDefault();
              startPushToTalk();
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              stopPushToTalk();
            }}
            aria-label="Push to talk"
            disabled={holdToTalkDisabled}
          >
            <Mic className="h-4 w-4" />
            <span className="hidden sm:inline">
              {pushToTalkActive ? "Recording…" : "Hold to talk"}
            </span>
          </button> */}
          <button
            className={cn(
              "shrink-0 inline-flex items-center gap-2 font-medium shadow-sm transition-all hover:shadow-md hover:scale-105 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100",
              sending && "animate-pulse",
            )}
            style={{
              backgroundColor: "var(--send-button-color)",
              color: "var(--send-button-text)",
              padding: "8px 12px",
              borderRadius: "var(--button-radius)",
              boxShadow: "var(--button-shadow)",
              fontSize: "var(--font-size)",
            }}
            onClick={handleSubmit}
            disabled={
              typing ||
              sending ||
              thinking ||
              isUploading ||
              (!value.trim() && !hasAttachments)
            }
            aria-label={text?.sendButtonLabel || "Send message"}
            onMouseEnter={(e) => {
              e.target.style.backgroundColor = "var(--send-button-hover)";
            }}
            onMouseLeave={(e) => {
              e.target.style.backgroundColor = "var(--send-button-color)";
            }}
          >
            <Send className="size-4" />
            <span className="hidden sm:inline">
              {text?.sendButtonText || "Send"}
            </span>
          </button>
        </div>
      </div>
      {/* {voiceStatusText && (
          <div
            className="mt-2 text-[11px]"
            style={{
              color:
                voiceStatus === "error"
                  ? "var(--destructive-color)"
                  : "var(--muted-foreground)",
            }}
          >
            {voiceStatusText}
          </div>
        )} */}
    </div>
  );
};
