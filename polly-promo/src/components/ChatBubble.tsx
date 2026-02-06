import React from "react";
import { useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";

interface ChatBubbleProps {
  message: string;
  isUser: boolean;
  startFrame: number;
  typewriter?: boolean;
  style?: React.CSSProperties;
}

export const ChatBubble: React.FC<ChatBubbleProps> = ({
  message,
  isUser,
  startFrame,
  typewriter = false,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const relativeFrame = frame - startFrame;

  if (relativeFrame < 0) return null;

  const enterProgress = spring({
    frame: relativeFrame,
    fps,
    config: { mass: 0.5, stiffness: 100, damping: 14 },
  });

  const opacity = interpolate(enterProgress, [0, 1], [0, 1]);
  const translateY = interpolate(enterProgress, [0, 1], [20, 0]);
  const scale = interpolate(enterProgress, [0, 1], [0.95, 1]);

  let displayText = message;
  if (typewriter) {
    const charsVisible = Math.floor(relativeFrame * 1.2);
    displayText = message.slice(0, Math.min(charsVisible, message.length));
  }

  const showCursor =
    typewriter &&
    displayText.length < message.length &&
    relativeFrame % 16 < 10;

  return (
    <div
      style={{
        opacity,
        transform: `translateY(${translateY}px) scale(${scale})`,
        display: "flex",
        justifyContent: isUser ? "flex-end" : "flex-start",
        ...style,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 14,
          maxWidth: "85%",
          flexDirection: isUser ? "row-reverse" : "row",
        }}
      >
        {/* Avatar */}
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            background: isUser
              ? "linear-gradient(135deg, #009688, #00bfa5)"
              : "linear-gradient(135deg, #E92063, #8b5cf6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 18,
            flexShrink: 0,
          }}
        >
          {isUser ? "D" : "A"}
        </div>
        {/* Bubble */}
        <div
          style={{
            background: isUser
              ? "rgba(0, 150, 136, 0.12)"
              : "rgba(233, 32, 99, 0.08)",
            border: `1px solid ${isUser ? "rgba(0, 150, 136, 0.25)" : "rgba(233, 32, 99, 0.15)"}`,
            borderRadius: 16,
            padding: "16px 22px",
            fontSize: 17,
            lineHeight: 1.6,
            color: "#e2e8f0",
            fontFamily: "Inter, system-ui, sans-serif",
          }}
        >
          {displayText}
          {showCursor && (
            <span style={{ color: "#E92063", marginLeft: 1 }}>|</span>
          )}
        </div>
      </div>
    </div>
  );
};
