import React from "react";
import { useCurrentFrame, interpolate, spring, useVideoConfig } from "remotion";

interface ChatWindowProps {
  startFrame?: number;
  children: React.ReactNode;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  startFrame = 0,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rel = frame - startFrame;

  const enterProgress = spring({
    frame: Math.max(0, rel),
    fps,
    config: { mass: 0.6, stiffness: 80, damping: 14 },
  });

  const opacity = interpolate(enterProgress, [0, 1], [0, 1]);
  const translateY = interpolate(enterProgress, [0, 1], [40, 0]);

  // Status dot pulse
  const dotPulse = 0.7 + Math.sin(frame * 0.08) * 0.3;

  return (
    <div
      style={{
        opacity,
        transform: `translateY(${translateY}px)`,
        background: "rgba(8, 8, 14, 0.95)",
        border: "1px solid rgba(255, 255, 255, 0.06)",
        borderRadius: 16,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      {/* Header bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          padding: "12px 18px",
          background: "rgba(255, 255, 255, 0.02)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
          gap: 10,
        }}
      >
        {/* Window controls */}
        <div style={{ display: "flex", gap: 6 }}>
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: "#ff5f57",
            }}
          />
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: "#febc2e",
            }}
          />
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: "#28c840",
            }}
          />
        </div>

        {/* Title */}
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          {/* Status dot */}
          <div
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: "#22c55e",
              opacity: dotPulse,
              boxShadow: `0 0 6px rgba(34, 197, 94, ${dotPulse * 0.5})`,
            }}
          />
          <span
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: "#94a3b8",
              fontFamily: "Inter, system-ui, sans-serif",
              letterSpacing: "0.02em",
            }}
          >
            Logfire AI Assistant
          </span>
        </div>

        {/* Spacer for symmetry */}
        <div style={{ width: 44 }} />
      </div>

      {/* Chat content area */}
      <div
        style={{
          flex: 1,
          padding: "16px 20px",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </div>
    </div>
  );
};
