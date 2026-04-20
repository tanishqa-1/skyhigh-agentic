import React from "react";
import { ChatMessagesPane } from "./chat/ChatMessagesPane";
import { ChatComposer } from "./chat/ChatComposer";

export const ChatDisplay = ({
  brand,
  theme,
  text,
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
  showConversationFeedback,
  conversationFeedback,
  conversationFeedbackPending,
  conversationFeedbackError,
  onConversationFeedback,
  voiceEnabled,
  voiceStatus,
  voiceError,
  pushToTalkActive,
  onPushToTalkStart,
  onPushToTalkEnd,
}) => {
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
    <main className="min-h-screen flex flex-col bg-white justify-center items-center p-4">
      <div className="w-full max-w-4xl mx-auto">
        <div className="flex-1 flex flex-col overflow-hidden">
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
            liveAgentActive={false} // Always false for ChatDisplay
            liveAgentSession={{}} // Empty object for ChatDisplay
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
    </main>
  );
};
