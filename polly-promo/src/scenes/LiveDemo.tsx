import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  interpolate,
  spring,
  useVideoConfig,
} from "remotion";
import { GradientBackground } from "../components/GradientBackground";
import { ChatWindow } from "../components/ChatWindow";
import { AnimatedChart } from "../components/AnimatedChart";
import { NoiseBg } from "../components/NoiseBg";

const CHART_DATA = [
  { label: "Logfire API", value: 3812, color: "#ef4444" },
  { label: "LLM Call", value: 2341, color: "#d946ef" },
  { label: "Chart Gen", value: 892, color: "#8b5cf6" },
  { label: "DB Query", value: 145, color: "#d946ef" },
  { label: "Auth", value: 12, color: "#22c55e" },
];

/* ── Compact chat message ─────────────────────────────── */
const Msg: React.FC<{
  text: string;
  isUser: boolean;
  startFrame: number;
  typewriter?: boolean;
  charsPerFrame?: number;
}> = ({ text, isUser, startFrame, typewriter, charsPerFrame = 2 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rel = frame - startFrame;
  if (rel < 0) return null;

  const progress = spring({
    frame: rel,
    fps,
    config: { mass: 0.35, stiffness: 140, damping: 14 },
  });

  let displayText = text;
  if (typewriter) {
    const chars = Math.floor(rel * charsPerFrame);
    displayText = text.slice(0, Math.min(chars, text.length));
  }
  const showCursor =
    typewriter && displayText.length < text.length && rel % 16 < 10;

  return (
    <div
      style={{
        opacity: interpolate(progress, [0, 1], [0, 1]),
        transform: `translateY(${interpolate(progress, [0, 1], [10, 0])}px)`,
        display: "flex",
        justifyContent: isUser ? "flex-end" : "flex-start",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 10,
          maxWidth: "85%",
          flexDirection: isUser ? "row-reverse" : "row",
        }}
      >
        {/* Avatar */}
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: "50%",
            background: isUser
              ? "linear-gradient(135deg, #009688, #00bfa5)"
              : "linear-gradient(135deg, #E92063, #8b5cf6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 14,
            fontWeight: 700,
            color: "white",
            flexShrink: 0,
          }}
        >
          {isUser ? "D" : "A"}
        </div>
        {/* Bubble */}
        <div
          style={{
            background: isUser
              ? "rgba(0, 150, 136, 0.08)"
              : "rgba(233, 32, 99, 0.06)",
            border: `1px solid ${isUser ? "rgba(0, 150, 136, 0.18)" : "rgba(233, 32, 99, 0.1)"}`,
            borderRadius: 14,
            padding: "11px 16px",
            fontSize: 16,
            lineHeight: 1.55,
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

/*
 * ── Timeline (~492 frames) ──────────────────────────────
 *
 *   0-10   ChatWindow enters
 *  15-32   User types "Show me all errors..."
 *  42-102  AI types error response
 * 112-131  User types "Why is the API so slow?"
 * 140-221  AI types breakdown response
 * 225-248  Table rows stagger in
 * 248-278  Timeout row glow
 * 260-290  Chart bars animate
 * 305-312  User types "How do I fix this?"
 * 320-394  AI types fix suggestion
 */

/* ── Scene ────────────────────────────────────────────── */
export const LiveDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Table
  const tableStart = 225;
  const tableOpacity = interpolate(frame - tableStart, [0, 15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Timeout row highlight glow
  const timeoutGlow =
    frame >= 248 && frame < 278
      ? interpolate(frame, [248, 258, 278], [0, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  return (
    <AbsoluteFill>
      <GradientBackground variant="cool" />
      <NoiseBg speed={0.006} color="#60a5fa" baseOpacity={0.08} circleRadius={2} maxOffset={20} rows={8} cols={12} />

      {/* Centered chat window */}
      <div
        style={{
          position: "absolute",
          top: 40,
          bottom: 40,
          left: "50%",
          transform: "translateX(-50%)",
          width: 1050,
        }}
      >
        <ChatWindow startFrame={0}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            {/* Exchange 1: Errors */}
            <Msg
              text="Show me all errors from the last 2 hours"
              isUser
              startFrame={15}
              typewriter
              charsPerFrame={2.5}
            />
            <Msg
              text="Found 12 errors across 3 endpoints. The most frequent is a timeout on /api/chat with 8 occurrences in the last 2 hours."
              isUser={false}
              startFrame={42}
              typewriter
              charsPerFrame={2}
            />

            {/* Exchange 2: Breakdown */}
            <Msg
              text="Why is the API so slow? Break down the request."
              isUser
              startFrame={112}
              typewriter
              charsPerFrame={2.5}
            />
            <Msg
              text="The API call took 3.8s — that's 73% of total request time. The bottleneck is a TIMEOUT on the external Logfire endpoint. Here's the breakdown:"
              isUser={false}
              startFrame={140}
              typewriter
              charsPerFrame={1.8}
            />

            {/* Inline: Results table */}
            {frame >= tableStart && (
              <div
                style={{
                  opacity: tableOpacity,
                  marginLeft: 44,
                  marginRight: 40,
                  background: "rgba(12, 12, 20, 0.9)",
                  border: "1px solid rgba(255, 255, 255, 0.06)",
                  borderRadius: 12,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    padding: "8px 16px",
                    background: "rgba(255, 255, 255, 0.03)",
                    borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
                    fontFamily: "Inter, system-ui, sans-serif",
                    fontSize: 10,
                    fontWeight: 600,
                    color: "#6b7280",
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                  }}
                >
                  <span style={{ flex: 2 }}>Span</span>
                  <span style={{ flex: 1, textAlign: "right" }}>Duration</span>
                  <span style={{ flex: 1, textAlign: "right" }}>Status</span>
                </div>
                {[
                  {
                    name: "http.logfire_api",
                    duration: "3812ms",
                    status: "TIMEOUT",
                    color: "#ef4444",
                    isError: true,
                  },
                  {
                    name: "llm.chat_completion",
                    duration: "2341ms",
                    status: "OK",
                    color: "#22c55e",
                    isError: false,
                  },
                  {
                    name: "tool.generate_chart",
                    duration: "892ms",
                    status: "OK",
                    color: "#22c55e",
                    isError: false,
                  },
                  {
                    name: "db.get_conversation",
                    duration: "145ms",
                    status: "OK",
                    color: "#22c55e",
                    isError: false,
                  },
                  {
                    name: "auth.verify_token",
                    duration: "12ms",
                    status: "OK",
                    color: "#22c55e",
                    isError: false,
                  },
                ].map((row, i) => {
                  const rowDelay = tableStart + 5 + i * 3;
                  const rowOp = interpolate(frame - rowDelay, [0, 8], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  });
                  return (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        padding: "7px 16px",
                        borderBottom: "1px solid rgba(255, 255, 255, 0.03)",
                        fontFamily: "JetBrains Mono, monospace",
                        fontSize: 12,
                        opacity: rowOp,
                        background: row.isError
                          ? `rgba(239, 68, 68, ${timeoutGlow * 0.08})`
                          : "transparent",
                        transition: "background 0.1s",
                      }}
                    >
                      <span style={{ flex: 2, color: "#e2e8f0" }}>
                        {row.name}
                      </span>
                      <span
                        style={{
                          flex: 1,
                          textAlign: "right",
                          color: "#94a3b8",
                        }}
                      >
                        {row.duration}
                      </span>
                      <span
                        style={{
                          flex: 1,
                          textAlign: "right",
                          color: row.color,
                          fontWeight: 600,
                        }}
                      >
                        {row.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Inline: Bar chart */}
            <div style={{ marginLeft: 44, marginRight: 40 }}>
              <AnimatedChart
                data={CHART_DATA}
                startFrame={260}
                width={940}
                height={200}
                title="Request Duration Breakdown"
              />
            </div>

            {/* Exchange 3: Fix */}
            <Msg
              text="How do I fix this?"
              isUser
              startFrame={305}
              typewriter
              charsPerFrame={2.5}
            />
            <Msg
              text="Add a connection pool limit (max_connections=10) and set a 2s timeout on the external API call. Also consider caching frequently queried schemas to reduce load."
              isUser={false}
              startFrame={320}
              typewriter
              charsPerFrame={2.2}
            />
          </div>
        </ChatWindow>
      </div>

    </AbsoluteFill>
  );
};
