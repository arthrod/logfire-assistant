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

export const SolutionReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // ── Beat 1 (frames 0-30): Logo elastic bounce ──
  const logoProgress = spring({
    frame,
    fps,
    config: { mass: 0.8, stiffness: 50, damping: 8 },
  });
  const logoScale = interpolate(logoProgress, [0, 1], [0.2, 1.0]);
  const logoOpacity = interpolate(logoProgress, [0, 1], [0, 1]);

  // Pulsing glow
  const glowPulse = Math.sin(frame * 0.06) * 0.3 + 0.7;

  // ── Beat 3 (frames 55-85): Tagline springs up ──
  const taglineProgress = spring({
    frame: Math.max(0, frame - 55),
    fps,
    config: { mass: 0.5, stiffness: 90, damping: 14 },
  });

  // ── Beat 4 (frames 70-100): Horizontal divider ──
  const dividerWidth = interpolate(frame, [70, 100], [0, 250], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dividerOpacity = interpolate(frame, [70, 90], [0, 0.6], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ── Beat 5 (frames 85-120): Typewriter subtitle ──
  const typewriterText = "Ask in English. Get instant answers.";
  const charsPerFrame = 1.8;
  const typewriterRel = frame - 85;
  const visibleChars =
    typewriterRel < 0
      ? 0
      : Math.min(
          Math.floor(typewriterRel * charsPerFrame),
          typewriterText.length,
        );
  const typewriterVisible = typewriterText.slice(0, visibleChars);
  const cursorBlink = Math.sin(frame * 0.2) > 0;
  const showCursor = frame >= 85 && visibleChars <= typewriterText.length;

  // ── Decorative ring rotation ──
  const ringRotation = frame * 0.8;

  return (
    <AbsoluteFill>
      <GradientBackground variant="dramatic" pulseSpeed={0.03} />
      <NoiseBg speed={0.01} color="#8b5cf6" baseOpacity={0.1} circleRadius={2.5} maxOffset={25} />

      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          // No manual fade-out — the wipe transition handles the exit
        }}
      >
        {/* Decorative rotating rings */}
        <div
          style={{
            position: "absolute",
            width: 400,
            height: 400,
            opacity: logoOpacity * 0.15,
          }}
        >
          <svg
            viewBox="0 0 400 400"
            style={{ width: "100%", height: "100%" }}
          >
            <circle
              cx="200"
              cy="200"
              r="180"
              fill="none"
              stroke="#E92063"
              strokeWidth="0.5"
              strokeDasharray="8 12"
              transform={`rotate(${ringRotation} 200 200)`}
            />
            <circle
              cx="200"
              cy="200"
              r="150"
              fill="none"
              stroke="#d946ef"
              strokeWidth="0.5"
              strokeDasharray="4 16"
              transform={`rotate(${-ringRotation * 0.7} 200 200)`}
            />
            <circle
              cx="200"
              cy="200"
              r="120"
              fill="none"
              stroke="#8b5cf6"
              strokeWidth="0.5"
              strokeDasharray="6 10"
              transform={`rotate(${ringRotation * 0.5} 200 200)`}
            />
          </svg>
        </div>

        <div style={{ textAlign: "center", zIndex: 10 }}>
          {/* Beat 1: Logo icon */}
          <div
            style={{
              opacity: logoOpacity,
              transform: `scale(${logoScale})`,
              marginBottom: 32,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 16,
                background: "linear-gradient(135deg, #E92063, #b8174d)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: `0 0 ${30 * glowPulse}px rgba(233, 32, 99, ${0.3 * glowPulse})`,
              }}
            >
              <svg width="36" height="36" viewBox="0 0 56 56" fill="none">
                {/* Fire icon */}
                <path
                  d="M28 6C28 6 18 18 18 28C18 33.5 22.5 38 28 38C33.5 38 38 33.5 38 28C38 18 28 6 28 6Z"
                  fill="white"
                  opacity="0.9"
                />
                <path
                  d="M28 18C28 18 22 26 22 30C22 33.3 24.7 36 28 36C31.3 36 34 33.3 34 30C34 26 28 18 28 18Z"
                  fill="#E92063"
                  opacity="0.7"
                />
                {/* AI sparkle */}
                <circle cx="40" cy="12" r="3" fill="white" opacity="0.8" />
                <line
                  x1="40"
                  y1="7"
                  x2="40"
                  y2="17"
                  stroke="white"
                  strokeWidth="1"
                  opacity="0.5"
                />
                <line
                  x1="35"
                  y1="12"
                  x2="45"
                  y2="12"
                  stroke="white"
                  strokeWidth="1"
                  opacity="0.5"
                />
              </svg>
            </div>
          </div>

          {/* Beat 2: Product name — word-by-word kinetic reveal */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "0 22px",
            }}
          >
            <KineticText
              text="Logfire AI"
              startFrame={20}
              mode="wordByWord"
              fontSize={72}
              fontWeight={900}
              color="#f1f5f9"
            />
            <KineticText
              text="Assistant"
              startFrame={35}
              mode="wordByWord"
              fontSize={72}
              fontWeight={900}
              color="#f1f5f9"
              wordStyle={{
                background:
                  "linear-gradient(135deg, #E92063, #ff4081, #8b5cf6)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            />
          </div>

          {/* Beat 3: Tagline springs up */}
          <div
            style={{
              opacity: taglineProgress,
              transform: `translateY(${interpolate(taglineProgress, [0, 1], [15, 0])}px)`,
              marginTop: 28,
              fontSize: 24,
              fontWeight: 400,
              color: "#6b7280",
              fontFamily: "Inter, system-ui, sans-serif",
              letterSpacing: "-0.01em",
            }}
          >
            AI-Powered Debugging for Pydantic Logfire
          </div>

          {/* Beat 4: Horizontal divider line */}
          <div
            style={{
              width: dividerWidth,
              height: 1,
              background:
                "linear-gradient(90deg, transparent, #E92063, transparent)",
              margin: "24px auto",
              opacity: dividerOpacity,
            }}
          />

          {/* Beat 5: Typewriter subtitle */}
          <div
            style={{
              fontSize: 20,
              fontFamily: "'JetBrains Mono', monospace",
              color: "#94a3b8",
              letterSpacing: "-0.01em",
              minHeight: 28,
            }}
          >
            {typewriterVisible}
            {showCursor && (
              <span
                style={{
                  opacity: cursorBlink ? 1 : 0,
                  color: "#94a3b8",
                  marginLeft: 1,
                }}
              >
                |
              </span>
            )}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
