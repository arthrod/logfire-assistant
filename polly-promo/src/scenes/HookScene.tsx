import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  spring,
  interpolate,
} from "remotion";
import { GradientBackground } from "../components/GradientBackground";
import { KineticText } from "../components/KineticText";
import { NoiseBg } from "../components/NoiseBg";

/* Floating error snippets — drifting code fragments for visual chaos */
const ERROR_LINES = [
  { text: "TimeoutError: Connection timed out", y: 120, speed: 1.1, startX: -300 },
  { text: "ERROR 500: Internal Server Error", y: 280, speed: 0.7, startX: 500 },
  { text: "raise ValueError('invalid trace_id')", y: 440, speed: 0.9, startX: -150 },
  { text: "CRITICAL: Memory exceeded 2.4GB", y: 600, speed: 0.6, startX: 350 },
  { text: "ConnectionRefusedError: [Errno 111]", y: 760, speed: 0.8, startX: -250 },
  { text: "asyncio.TimeoutError after 30.0s", y: 900, speed: 1.0, startX: 100 },
  { text: "Failed to parse span: 408 Timeout", y: 200, speed: 0.5, startX: 700 },
  { text: "psycopg2.OperationalError: server closed", y: 520, speed: 0.75, startX: -400 },
];

export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Headline finishes around frame 37 (37 chars * 1 stagger)
  // "nightmare" glow pulse kicks in after headline settles
  const nightmareSettled = frame > 45;
  const nightmareGlow = nightmareSettled
    ? Math.sin((frame - 45) * 0.15) * 0.5 + 0.5
    : 0;

  // Error snippets fade in/out
  const errorsOpacity = interpolate(frame, [5, 20, 130, 145], [0, 0.1, 0.1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Content fade-out before transition to screenshots
  const contentFade = interpolate(frame, [120, 142], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Pain points — horizontal, with colored accent, lineSlam
  const painPoints = [
    { text: "Massive traces.", startFrame: 55, color: "#ef4444" },
    { text: "Complex prompts.", startFrame: 72, color: "#f59e0b" },
    { text: "Zero answers.", startFrame: 89, color: "#E92063" },
  ];

  return (
    <AbsoluteFill>
      <GradientBackground variant="dramatic" pulseSpeed={0.025} />
      <NoiseBg speed={0.008} color="#ef4444" baseOpacity={0.12} circleRadius={2.5} maxOffset={25} />

      {/* Floating error code fragments */}
      {ERROR_LINES.map((err, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: ((err.startX + frame * err.speed * 2) % 2400) - 500,
            top: err.y,
            fontSize: 13,
            fontFamily: "JetBrains Mono, monospace",
            color: "#ef4444",
            opacity: errorsOpacity,
            whiteSpace: "nowrap",
            letterSpacing: "0.02em",
          }}
        >
          {err.text}
        </div>
      ))}

      {/* Subtle scan lines */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(255,255,255,0.008) 3px, rgba(255,255,255,0.008) 4px)",
          zIndex: 1,
        }}
      />

      {/* Main content */}
      <AbsoluteFill
        style={{
          zIndex: 2,
          justifyContent: "center",
          alignItems: "center",
          opacity: contentFade,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            marginTop: -40,
          }}
        >
          {/* Beat 1: Main headline — char-by-char */}
          <div style={{ position: "relative" }}>
            <KineticText
              text="Debugging AI agents is a nightmare."
              startFrame={0}
              mode="charByChar"
              fontSize={76}
              fontWeight={900}
              highlightWord="nightmare."
              highlightColor="#E92063"
              charStagger={1}
            />
            {/* Red glow behind "nightmare" after it lands */}
            {nightmareSettled && (
              <div
                style={{
                  position: "absolute",
                  right: 0,
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: 500,
                  height: 80,
                  background: `radial-gradient(ellipse, rgba(233, 32, 99, ${nightmareGlow * 0.15}) 0%, transparent 70%)`,
                  filter: "blur(20px)",
                  pointerEvents: "none",
                }}
              />
            )}
          </div>

          {/* Beat 2: Pain points — horizontal, slam in with scale */}
          <div
            style={{
              display: "flex",
              gap: 48,
              marginTop: 56,
            }}
          >
            {painPoints.map((point, i) => {
              const relFrame = frame - point.startFrame;
              const progress = spring({
                frame: Math.max(0, relFrame),
                fps,
                config: { mass: 0.5, stiffness: 120, damping: 10 },
              });
              const opacity = relFrame < 0 ? 0 : interpolate(progress, [0, 1], [0, 1]);
              const scale = relFrame < 0 ? 1.8 : interpolate(progress, [0, 1], [1.8, 1]);

              return (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    opacity,
                    transform: `scale(${scale})`,
                    willChange: "transform, opacity",
                  }}
                >
                  {/* Color accent bar */}
                  <div
                    style={{
                      width: 3,
                      height: 28,
                      borderRadius: 2,
                      background: point.color,
                      boxShadow: `0 0 12px ${point.color}60`,
                    }}
                  />
                  <span
                    style={{
                      fontSize: 26,
                      fontWeight: 600,
                      fontFamily: "Inter, system-ui, sans-serif",
                      color: "#94a3b8",
                      letterSpacing: "-0.01em",
                    }}
                  >
                    {point.text}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
