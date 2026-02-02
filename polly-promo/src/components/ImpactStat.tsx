import React from "react";
import { useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";

interface ImpactStatProps {
  value: string;
  label: string;
  color: string;
  startFrame: number;
}

export const ImpactStat: React.FC<ImpactStatProps> = ({
  value,
  label,
  color,
  startFrame,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rel = frame - startFrame;

  if (rel < 0) return null;

  // Value slams from big to normal
  const valueProgress = spring({
    frame: rel,
    fps,
    config: { mass: 0.5, stiffness: 80, damping: 10 },
  });
  const valueScale = interpolate(valueProgress, [0, 1], [2.2, 1.0]);
  const valueOpacity = interpolate(valueProgress, [0, 1], [0, 1]);

  // Label fades up after value
  const labelProgress = spring({
    frame: Math.max(0, rel - 8),
    fps,
    config: { mass: 0.4, stiffness: 100, damping: 14 },
  });
  const labelOpacity = interpolate(labelProgress, [0, 1], [0, 1]);
  const labelY = interpolate(labelProgress, [0, 1], [15, 0]);

  // Subtle glow pulse after settled
  const glowPulse = rel > 20 ? 0.3 + Math.sin((rel - 20) * 0.06) * 0.15 : 0;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
      }}
    >
      <div
        style={{
          fontSize: 80,
          fontWeight: 900,
          fontFamily: "Inter, system-ui, sans-serif",
          color,
          transform: `scale(${valueScale})`,
          opacity: valueOpacity,
          textShadow: `0 0 30px rgba(${hexToRgb(color)}, ${glowPulse})`,
          letterSpacing: "-0.03em",
          lineHeight: 1,
          willChange: "transform, opacity",
        }}
      >
        {value}
      </div>
      <div
        style={{
          fontSize: 24,
          fontWeight: 400,
          fontFamily: "Inter, system-ui, sans-serif",
          color: "#6b7280",
          opacity: labelOpacity,
          transform: `translateY(${labelY}px)`,
          willChange: "transform, opacity",
        }}
      >
        {label}
      </div>
    </div>
  );
};

function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r}, ${g}, ${b}`;
}
