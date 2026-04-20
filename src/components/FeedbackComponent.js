import React from "react";
import { cn } from "../utilities/cn";

export const FeedbackComponent = ({
  value,
  pending,
  error,
  onSubmit,
  text,
}) => {
  const prompt =
    text?.conversationFeedbackPrompt ||
    "Was this conversation helpful for you?";
  const positiveLabel = text?.feedbackYes || "Yes";
  const negativeLabel = text?.feedbackNo || "No";
  const thankYou =
    text?.feedbackThankYou || "Thanks — your feedback helps improve the docs.";

  const handleClick = (direction) => {
    if (pending || value) return;
    onSubmit?.(direction);
  };

  return (
    <div
      className="mt-3 rounded-lg border p-3 text-sm"
      style={{
        borderColor: "var(--border-color)",
        backgroundColor: "var(--background-color)",
        color: "var(--foreground-color)",
      }}
    >
      <div className="font-medium mb-2">{prompt}</div>
      <div className="flex items-center gap-2">
        {["up", "down"].map((dir) => {
          const isActive = value === dir;
          return (
            <button
              key={dir}
              type="button"
              disabled={pending || Boolean(value)}
              onClick={() => handleClick(dir)}
              className={cn(
                "px-3 py-1 rounded-md border text-xs transition-colors",
                isActive && "opacity-90",
              )}
              style={{
                backgroundColor: isActive
                  ? "var(--primary-color)"
                  : "var(--muted-color)",
                color: isActive
                  ? "var(--primary-foreground)"
                  : "var(--foreground-color)",
                borderColor: "var(--border-color)",
                borderRadius: "var(--button-radius)",
              }}
            >
              {dir === "up" ? positiveLabel : negativeLabel}
            </button>
          );
        })}
      </div>
      {pending && (
        <p
          className="mt-2 text-xs"
          style={{ color: "var(--muted-foreground)" }}
        >
          {text?.sendingFeedbackText || "Submitting feedback…"}
        </p>
      )}
      {value && !pending && (
        <p
          className="mt-2 text-xs"
          style={{ color: "var(--muted-foreground)" }}
        >
          {thankYou}
        </p>
      )}
      {error && (
        <p
          className="mt-2 text-xs"
          style={{ color: "var(--destructive-color)" }}
        >
          {error}
        </p>
      )}
    </div>
  );
};
