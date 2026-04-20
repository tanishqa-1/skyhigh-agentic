import React from "react";

export const TypingDots = ({ theme, type }) => {
  const animationEnabled = theme?.enableAnimations !== false;

  return (
    <div
      className="flex items-center gap-2 px-3 text-sm "
      style={{
        color: "red",
        padding: type === "suggestions" ? "0" : "30px 0 20px 0",
      }}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`w-2.5 h-2.5 rounded-full inline-block ${animationEnabled ? "animate-bounce-dot" : ""}`}
          style={{
            backgroundColor: "red",
            animationDelay: animationEnabled ? `${i * 0.2}s` : "0s",
          }}
        />
      ))}
      {type == "suggestions"
        ? "Loading suggestions"
        : "Assistant is responding"}

      {animationEnabled && (
        <style>{`
          @keyframes bounce-dot {
            0%,
            80%,
            100% {
              transform: scale(0.5);
              opacity: 0.3;
            }
            40% {
              transform: scale(1);
              opacity: 1;
            }
          }
          .animate-bounce-dot {
            animation: bounce-dot 1.2s infinite ease-in-out;
          }
        `}</style>
      )}
    </div>
  );
};
