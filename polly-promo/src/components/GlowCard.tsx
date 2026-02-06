import React from "react";
import { useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";

interface GlowCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  enterFrame: number;
  glowFrame?: number;
  glowDuration?: number;
  color?: string;
}

export const GlowCard: React.FC<GlowCardProps> = ({
  icon,
  title,
  description,
  enterFrame,
  glowFrame,
  glowDuration = 40,
  color = "#E92063",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const relativeFrame = frame - enterFrame;

  if (relativeFrame < 0) return null;

  const enterProgress = spring({
    frame: relativeFrame,
    fps,
    config: { mass: 0.6, stiffness: 80, damping: 12 },
  });

  const scale = interpolate(enterProgress, [0, 1], [0.8, 1]);
  const opacity = interpolate(enterProgress, [0, 1], [0, 1]);
  const translateY = interpolate(enterProgress, [0, 1], [40, 0]);

  // Glow effect
  let glowOpacity = 0;
  if (glowFrame !== undefined) {
    const glowRelative = frame - glowFrame;
    if (glowRelative >= 0 && glowRelative <= glowDuration) {
      glowOpacity = interpolate(
        glowRelative,
        [0, glowDuration * 0.3, glowDuration],
        [0, 0.8, 0],
        { extrapolateRight: "clamp" }
      );
    }
  }

  return (
    <div
      style={{
        opacity,
        transform: `translateY(${translateY}px) scale(${scale})`,
        position: "relative",
      }}
    >
      {/* Glow border */}
      <div
        style={{
          position: "absolute",
          inset: -2,
          borderRadius: 20,
          background: `linear-gradient(135deg, ${color}, transparent, ${color})`,
          opacity: glowOpacity,
          filter: "blur(4px)",
        }}
      />
      {/* Card body */}
      <div
        style={{
          background: "rgba(18, 18, 26, 0.9)",
          border: `1px solid rgba(255, 255, 255, ${0.06 + glowOpacity * 0.2})`,
          borderRadius: 18,
          padding: "32px 28px",
          backdropFilter: "blur(20px)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 16,
          position: "relative",
          zIndex: 1,
        }}
      >
        <div
          style={{
            fontSize: 42,
            lineHeight: 1,
            filter: `drop-shadow(0 0 ${8 + glowOpacity * 15}px ${color}60)`,
          }}
        >
          {icon}
        </div>
        <div
          style={{
            fontSize: 20,
            fontWeight: 700,
            color: "white",
            textAlign: "center",
            fontFamily: "Inter, system-ui, sans-serif",
            letterSpacing: "-0.02em",
          }}
        >
          {title}
        </div>
        <div
          style={{
            fontSize: 14,
            color: "#a0a0b0",
            textAlign: "center",
            lineHeight: 1.5,
            fontFamily: "Inter, system-ui, sans-serif",
          }}
        >
          {description}
        </div>
      </div>
    </div>
  );
};
