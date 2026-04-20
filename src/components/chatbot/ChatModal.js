import React from "react";
import { ChatHeader } from "../ChatHeader";
import { ChatMessagesPane } from "../chat/ChatMessagesPane";
import { ChatComposer } from "../chat/ChatComposer";

export const ChatModal = ({
  open,
  brand,
  theme,
  text,
  statusMeta,
  handleModalClick,
  onClose,
  clearChat,
  filters,
  selectedFilters,
  onSelectFilters,
  isSearchMode,
  onToggleMode,
  messages,
  behavior,
  typing,
  thinking,
  sending,
  onFeedback,
  scrollRef,
  suggestions,
  loadingSuggestions,
  onSuggestionClick,
  behaviorConfig,
  input,
  onInputChange,
  onSend,
  pendingFiles,
  pendingImages,
  processingFiles,
  removePendingFile,
  removePendingImage,
  attachFiles,
  attachImages,
  connectionStatus,
  isMock,
  liveAgentActive,
  liveAgentSession,
  showConversationFeedback,
  conversationFeedback,
  conversationFeedbackPending,
  conversationFeedbackError,
  onConversationFeedback,
  toast,
  onCloseToast,
  onEndLiveAgent,
  voiceMuted,
  onToggleVoiceMute,
  voiceEnabled,
  voiceStatus,
  voiceError,
  pushToTalkActive,
  onPushToTalkStart,
  onPushToTalkEnd,
}) => {
  if (!open) {
    return null;
  }

  const poweredByLabel = text?.poweredByLabel ?? (
    <>
      Powered by{" "}
      <img
        src="https://qualys2811poc.searchunify.ai/su-logo-black.6965efbec16c37a1.svg"
        alt="SearchUnify Logo"
        className="inline-block h-4 ml-1"
      />
    </>
  );

  return (
    <div
      id="su-chatbot-modal"
      role="dialog"
      aria-modal="true"
      aria-label={text?.chatWindowLabel || "Chat window"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[1px]"
      onClick={handleModalClick}
    >
      <div
        className="m-4 flex flex-col justify-between"
        style={{
          width: "var(--modal-width)",
          height: "var(--modal-height)",
          maxWidth: "var(--modal-max-width)",
          maxHeight: "var(--modal-max-height)",
          minWidth: "var(--modal-min-width)",
          minHeight: "var(--modal-min-height)",
          borderRadius: "var(--modal-radius)",
          backgroundColor: "var(--background-color)",
          color: "var(--foreground-color)",
          border: `1px solid var(--border-color)`,
          boxShadow: "var(--modal-shadow)",
          overflow: "hidden",
        }}
      >
        {/* <ChatHeader
          brand={brand}
          theme={theme}
          text={text}
          connectionStatus={connectionStatus}
          isMock={isMock}
          onClearChat={clearChat}
          onClose={onClose}
          hasMessages={messages.length > 1}
          statusText={statusMeta.label}
          voiceMuted={voiceMuted}
          onToggleVoiceMute={onToggleVoiceMute}
          filters={filters}
          setSelectedFilters={onSelectFilters}
          selectedFilters={selectedFilters}
          isSearchMode={isSearchMode}
          onToggleMode={onToggleMode}
          liveAgentActive={liveAgentActive}
          liveAgentSession={liveAgentSession}
        /> */}
        {(toast || liveAgentActive) && (
          <div className="px-4 pt-2 pb-1 space-y-2 text-xs">
            {toast && (
              <div
                className="flex items-center justify-between rounded-md border px-3 py-2 shadow-sm"
                style={{
                  borderColor: "var(--border-color)",
                  backgroundColor: "var(--muted-color)",
                  color: "var(--foreground-color)",
                }}
              >
                <span>{toast}</span>
                <button
                  type="button"
                  onClick={onCloseToast}
                  className="ml-3 text-sm"
                  style={{ color: "var(--muted-foreground)" }}
                  aria-label="Dismiss notification"
                >
                  ×
                </button>
              </div>
            )}
            {liveAgentActive && (
              <div
                className="flex flex-wrap items-center gap-2 rounded-md border px-3 py-2"
                style={{
                  borderColor: "var(--border-color)",
                  backgroundColor: "var(--background-color)",
                  color: "var(--foreground-color)",
                }}
              >
                <span
                  className="rounded-full px-2 py-1 text-[11px] font-semibold uppercase tracking-wide"
                  style={{
                    backgroundColor: "var(--muted-color)",
                    color: "var(--muted-foreground)",
                  }}
                >
                  Status
                </span>
                {liveAgentActive && (
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                    Live agent connected
                  </span>
                )}
                {liveAgentActive && onEndLiveAgent && (
                  <button
                    type="button"
                    onClick={onEndLiveAgent}
                    className="ml-auto rounded-md border px-2 py-1 text-[11px] font-semibold transition hover:shadow-sm"
                    style={{
                      borderColor: "var(--border-color)",
                      color: "var(--foreground-color)",
                      backgroundColor: "var(--background-color)",
                    }}
                  >
                    Return to assistant
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <div
          style={{ display: !isSearchMode ? "flex" : "none" }}
          className="flex-1 flex flex-col overflow-hidden"
        >
          <ChatMessagesPane
            messages={messages}
            behavior={behavior}
            brand={brand}
            theme={theme}
            text={text}
            typing={typing}
            thinking={thinking}
            sending={sending}
            onFeedback={onFeedback}
            scrollRef={scrollRef}
            suggestions={suggestions}
            loadingSuggestions={loadingSuggestions}
            onSuggestionClick={onSuggestionClick}
            defaultSuggestions={behaviorConfig.suggestions}
            liveAgentActive={liveAgentActive}
            liveAgentSession={liveAgentSession}
            showConversationFeedback={showConversationFeedback}
            conversationFeedback={conversationFeedback}
            conversationFeedbackPending={conversationFeedbackPending}
            conversationFeedbackError={conversationFeedbackError}
            onConversationFeedback={onConversationFeedback}
          />

          <ChatComposer
            value={input}
            onChange={onInputChange}
            onSend={onSend}
            pendingFiles={pendingFiles}
            pendingImages={pendingImages}
            processingFiles={processingFiles}
            removePendingFile={removePendingFile}
            removePendingImage={removePendingImage}
            attachFiles={attachFiles}
            attachImages={attachImages}
            behavior={behaviorConfig}
            theme={theme}
            text={text}
            typing={typing}
            sending={sending}
            thinking={thinking}
            voiceEnabled={voiceEnabled}
            voiceStatus={voiceStatus}
            voiceError={voiceError}
            pushToTalkActive={pushToTalkActive}
            onPushToTalkStart={onPushToTalkStart}
            onPushToTalkEnd={onPushToTalkEnd}
          />
          <div
            className="text-center text-[11px] mt-2 mb-1"
            style={{ color: "var(--muted-foreground)" }}
            aria-hidden="true"
          >
            {poweredByLabel}
          </div>
        </div>
      </div>
    </div>
  );
};
