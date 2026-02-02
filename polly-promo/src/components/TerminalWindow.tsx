import React from "react";
import { useCurrentFrame, interpolate } from "remotion";

interface TerminalLine {
  text: string;
  color?: string;
  indent?: number;
}

interface TerminalWindowProps {
  lines: TerminalLine[];
  startFrame: number;
  linesPerFrame?: number;
  title?: string;
  style?: React.CSSProperties;
}

export const TerminalWindow: React.FC<TerminalWindowProps> = ({
  lines,
  startFrame,
  linesPerFrame = 0.15,
  title = "terminal",
  style,
}) => {
  const frame = useCurrentFrame();
  const relativeFrame = frame - startFrame;

  if (relativeFrame < 0) return null;

  const windowOpacity = interpolate(relativeFrame, [0, 15], [0, 1], {
    extrapolateRight: "clamp",
  });

  const visibleLines = Math.floor(relativeFrame * linesPerFrame);

  return (
    <div
      style={{
        opacity: windowOpacity,
        background: "rgba(10, 10, 15, 0.95)",
        border: "1px solid rgba(255, 255, 255, 0.08)",
        borderRadius: 14,
        overflow: "hidden",
        boxShadow: "0 25px 60px rgba(0, 0, 0, 0.5)",
        ...style,
      }}
    >
      {/* Title bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          padding: "12px 18px",
          background: "rgba(255, 255, 255, 0.03)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
          gap: 8,
        }}
      >
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: "50%",
            background: "#ff5f57",
          }}
        />
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: "50%",
            background: "#febc2e",
          }}
        />
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: "50%",
            background: "#28c840",
          }}
        />
        <span
          style={{
            marginLeft: 12,
            fontSize: 13,
            color: "#6b7280",
            fontFamily: "Inter, system-ui, sans-serif",
          }}
        >
          {title}
        </span>
      </div>
      {/* Content */}
      <div
        style={{
          padding: "18px 22px",
          fontFamily: "JetBrains Mono, Fira Code, monospace",
          fontSize: 14,
          lineHeight: 1.8,
        }}
      >
        {lines.slice(0, visibleLines).map((line, i) => {
          const lineRelative = relativeFrame - i / linesPerFrame;
          const lineOpacity =
            i === visibleLines - 1
              ? interpolate(lineRelative * linesPerFrame, [0, 1], [0.3, 1], {
                  extrapolateRight: "clamp",
                })
              : 1;

          return (
            <div
              key={i}
              style={{
                color: line.color || "#e2e8f0",
                opacity: lineOpacity,
                paddingLeft: (line.indent || 0) * 20,
                whiteSpace: "nowrap",
              }}
            >
              {line.text}
            </div>
          );
        })}
        {/* Blinking cursor */}
        <span
          style={{
            color: "#E92063",
            opacity: frame % 20 < 12 ? 1 : 0,
            fontSize: 16,
          }}
        >
          _
        </span>
      </div>
    </div>
  );
};
