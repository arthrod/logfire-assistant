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

function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r}, ${g}, ${b}`;
}

const STATS = [
  { value: 10, suffix: "x", label: "faster debugging", color: "#E92063", startFrame: 20 },
  { value: 0, display: "Zero", label: "SQL knowledge needed", color: "#8b5cf6", startFrame: 55 },
  { value: 100, suffix: "%", label: "open source", color: "#22c55e", startFrame: 90 },
];

export const PowerStats: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill>
      <GradientBackground variant="dramatic" pulseSpeed={0.03} />
      <NoiseBg speed={0.01} color="#E92063" baseOpacity={0.1} circleRadius={3} maxOffset={30} />

      {/* Section title */}
      <div
        style={{
          position: "absolute",
          top: 80,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          zIndex: 2,
        }}
      >
        <KineticText
          text="Why developers love it"
          startFrame={0}
          mode="wordByWord"
          fontSize={32}
          fontWeight={500}
          color="#6b7280"
          charStagger={4}
        />
      </div>

      {/* Stats row */}
      <AbsoluteFill
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 100,
          zIndex: 2,
        }}
      >
        {STATS.map((stat, i) => {
          const rel = frame - stat.startFrame;
          if (rel < 0) return <div key={i} style={{ width: 260 }} />;

          // Slam entrance
          const enterProgress = spring({
            frame: rel,
            fps,
            config: { mass: 0.5, stiffness: 80, damping: 10 },
          });
          const scale = interpolate(enterProgress, [0, 1], [2.5, 1.0]);
          const opacity = interpolate(enterProgress, [0, 1], [0, 1]);

          // Counting animation (20 frames to count up)
          const countProgress = Math.min(rel / 20, 1);
          const displayValue = stat.display
            ? stat.display
            : `${Math.round(stat.value * countProgress)}${stat.suffix}`;

          // Impact ring — expands and fades on slam
          const ringScale = interpolate(rel, [0, 20], [0.3, 2.5], {
            extrapolateRight: "clamp",
          });
          const ringOpacity = interpolate(rel, [0, 8, 20], [0.4, 0.2, 0], {
            extrapolateRight: "clamp",
          });

          // Glow pulse after settled
          const glowPulse =
            rel > 25 ? 0.3 + Math.sin((rel - 25) * 0.06) * 0.2 : 0;

          // Label
          const labelProgress = spring({
            frame: Math.max(0, rel - 10),
            fps,
            config: { mass: 0.4, stiffness: 100, damping: 14 },
          });

          return (
            <div
              key={i}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 12,
                width: 260,
                position: "relative",
              }}
            >
              {/* Impact ring */}
              <div
                style={{
                  position: "absolute",
                  top: "25%",
                  left: "50%",
                  width: 120,
                  height: 120,
                  borderRadius: "50%",
                  border: `2px solid ${stat.color}`,
                  transform: `translate(-50%, -50%) scale(${ringScale})`,
                  opacity: ringOpacity,
                  pointerEvents: "none",
                }}
              />

              {/* Value */}
              <div
                style={{
                  fontSize: 90,
                  fontWeight: 900,
                  fontFamily: "Inter, system-ui, sans-serif",
                  color: stat.color,
                  transform: `scale(${scale})`,
                  opacity,
                  textShadow: `0 0 40px rgba(${hexToRgb(stat.color)}, ${glowPulse})`,
                  letterSpacing: "-0.04em",
                  lineHeight: 1,
                  willChange: "transform, opacity",
                }}
              >
                {displayValue}
              </div>

              {/* Accent line */}
              <div
                style={{
                  width: interpolate(
                    labelProgress,
                    [0, 1],
                    [0, 60]
                  ),
                  height: 2,
                  borderRadius: 1,
                  background: stat.color,
                  opacity: interpolate(labelProgress, [0, 1], [0, 0.5]),
                }}
              />

              {/* Label */}
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 400,
                  fontFamily: "Inter, system-ui, sans-serif",
                  color: "#94a3b8",
                  opacity: interpolate(labelProgress, [0, 1], [0, 1]),
                  transform: `translateY(${interpolate(labelProgress, [0, 1], [12, 0])}px)`,
                  willChange: "transform, opacity",
                }}
              >
                {stat.label}
              </div>
            </div>
          );
        })}
      </AbsoluteFill>

      {/* Vertical dividers between stats */}
      {[0, 1].map((i) => {
        const dividerStart = STATS[i + 1].startFrame - 5;
        const rel = frame - dividerStart;
        if (rel < 0) return null;
        const height = interpolate(rel, [0, 15], [0, 80], {
          extrapolateRight: "clamp",
        });
        const dividerOpacity = interpolate(rel, [0, 10], [0, 0.15], {
          extrapolateRight: "clamp",
        });
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${33.3 + i * 33.3}%`,
              top: "50%",
              transform: "translate(-50%, -50%)",
              width: 1,
              height,
              background: "white",
              opacity: dividerOpacity,
              zIndex: 2,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
