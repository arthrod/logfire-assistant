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
 * ── Timeline (555 frames) ───────────────────────────────
 *
 *   0-10   ChatWindow enters
 *  15-32   User types "Show me all errors..."
 *  35-57   ▸ CUTAWAY "Natural language queries"
 *  60-121  AI types error response
 * 125-147  ▸ CUTAWAY "Error detection"
 * 150-170  User types "Why is the API so slow?"
 * 173-195  ▸ CUTAWAY "Performance analysis"
 * 198-278  AI types breakdown response
 * 275-295  Table rows stagger in
 * 295-325  Timeout row glow
 * 318-348  Chart bars animate
 * 352-374  ▸ CUTAWAY "Trace visualization"
 * 377-385  User types "How do I fix this?"
 * 390-480  AI types fix suggestion
 * 484-506  ▸ CUTAWAY "Actionable fixes"
 */
const CUTAWAYS = [
  { text: "Natural language queries", startFrame: 35, duration: 22 },
  { text: "Error detection", startFrame: 125, duration: 22 },
  { text: "Performance analysis", startFrame: 173, duration: 22 },
  { text: "Trace visualization", startFrame: 352, duration: 22 },
  { text: "Actionable fixes", startFrame: 484, duration: 22 },
];

/* ── Scene ────────────────────────────────────────────── */
export const LiveDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Table
  const tableStart = 275;
  const tableOpacity = interpolate(frame - tableStart, [0, 15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Timeout row highlight glow
  const timeoutGlow =
    frame >= 295 && frame < 325
      ? interpolate(frame, [295, 305, 325], [0, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  // Dim chat during cutaways
  const cutawayDim = CUTAWAYS.reduce((dim, c) => {
    const rel = frame - c.startFrame;
    if (rel < 0 || rel > c.duration) return dim;
    const fadeIn = interpolate(rel, [0, 6], [0, 1], { extrapolateRight: "clamp" });
    const fadeOut = interpolate(rel, [c.duration - 6, c.duration], [1, 0], { extrapolateLeft: "clamp" });
    return Math.max(dim, Math.min(fadeIn, fadeOut));
  }, 0);

  return (
    <AbsoluteFill>
      <GradientBackground variant="cool" />

      {/* Centered chat window */}
      <div
        style={{
          position: "absolute",
          top: 40,
          bottom: 40,
          left: "50%",
          transform: "translateX(-50%)",
          width: 1050,
          opacity: interpolate(cutawayDim, [0, 1], [1, 0.12]),
          transition: "opacity 0.15s",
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
              startFrame={60}
              typewriter
              charsPerFrame={2}
            />

            {/* Exchange 2: Breakdown */}
            <Msg
              text="Why is the API so slow? Break down the request."
              isUser
              startFrame={150}
              typewriter
              charsPerFrame={2.5}
            />
            <Msg
              text="The API call took 3.8s — that's 73% of total request time. The bottleneck is a TIMEOUT on the external Logfire endpoint. Here's the breakdown:"
              isUser={false}
              startFrame={198}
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
                startFrame={318}
                width={940}
                height={200}
                title="Request Duration Breakdown"
              />
            </div>

            {/* Exchange 3: Fix */}
            <Msg
              text="How do I fix this?"
              isUser
              startFrame={377}
              typewriter
              charsPerFrame={2.5}
            />
            <Msg
              text="Add a connection pool limit (max_connections=10) and set a 2s timeout on the external API call. Also consider caching frequently queried schemas to reduce load."
              isUser={false}
              startFrame={390}
              typewriter
              charsPerFrame={1.8}
            />
          </div>
        </ChatWindow>
      </div>

      {/* Cutaway overlays */}
      {CUTAWAYS.map((cutaway, i) => {
        const rel = frame - cutaway.startFrame;
        if (rel < 0 || rel > cutaway.duration) return null;
        const fadeIn = interpolate(rel, [0, 6], [0, 1], { extrapolateRight: "clamp" });
        const fadeOut = interpolate(rel, [cutaway.duration - 6, cutaway.duration], [1, 0], { extrapolateLeft: "clamp" });
        const opacity = Math.min(fadeIn, fadeOut);
        const textProgress = spring({
          frame: Math.max(0, rel - 3),
          fps,
          config: { mass: 0.4, stiffness: 120, damping: 12 },
        });
        return (
          <AbsoluteFill
            key={i}
            style={{
              justifyContent: "center",
              alignItems: "center",
              zIndex: 30,
            }}
          >
            <div
              style={{
                fontSize: 52,
                fontWeight: 800,
                fontFamily: "Inter, system-ui, sans-serif",
                color: "#f1f5f9",
                opacity: interpolate(textProgress, [0, 1], [0, 1]) * opacity,
                transform: `scale(${interpolate(textProgress, [0, 1], [0.85, 1])})`,
                letterSpacing: "-0.03em",
                textShadow: "0 0 60px rgba(233, 32, 99, 0.3)",
              }}
            >
              {cutaway.text}
            </div>
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};
