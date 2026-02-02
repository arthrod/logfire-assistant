import React from "react";
import { useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";

interface TechBadgeProps {
  name: string;
  color: string;
  enterFrame: number;
  x: number;
  y: number;
  size?: "sm" | "md" | "lg";
}

export const TechBadge: React.FC<TechBadgeProps> = ({
  name,
  color,
  enterFrame,
  x,
  y,
  size = "md",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const relativeFrame = frame - enterFrame;

  if (relativeFrame < 0) return null;

  const progress = spring({
    frame: relativeFrame,
    fps,
    config: { mass: 0.4, stiffness: 120, damping: 14 },
  });

  const scale = interpolate(progress, [0, 1], [0, 1]);
  const opacity = interpolate(progress, [0, 1], [0, 1]);

  const float = Math.sin((frame - enterFrame) * 0.04) * 3;

  const sizes = {
    sm: { fontSize: 14, px: 16, py: 8 },
    md: { fontSize: 17, px: 22, py: 10 },
    lg: { fontSize: 20, px: 28, py: 12 },
  };

  const s = sizes[size];

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `scale(${scale}) translateY(${float}px)`,
        opacity,
      }}
    >
      <div
        style={{
          background: `${color}18`,
          border: `1px solid ${color}50`,
          borderRadius: 12,
          padding: `${s.py}px ${s.px}px`,
          fontSize: s.fontSize,
          fontWeight: 600,
          color: color,
          fontFamily: "Inter, system-ui, sans-serif",
          letterSpacing: "-0.01em",
          whiteSpace: "nowrap",
          boxShadow: `0 0 20px ${color}15, inset 0 0 20px ${color}08`,
        }}
      >
        {name}
      </div>
    </div>
  );
};
