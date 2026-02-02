import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";

interface GradientBackgroundProps {
  variant?: "default" | "warm" | "cool" | "dramatic" | "minimal";
  pulseSpeed?: number;
}

export const GradientBackground: React.FC<GradientBackgroundProps> = ({
  variant = "default",
  pulseSpeed = 0.02,
}) => {
  const frame = useCurrentFrame();

  const pulse = Math.sin(frame * pulseSpeed) * 0.15 + 0.85;
  const rotation = frame * 0.3;

  const gradients: Record<string, string[]> = {
    default: ["#d946ef", "#a855f7"],
    warm: ["#d946ef", "#e879f9"],
    cool: ["#a855f7", "#c084fc"],
    dramatic: ["#d946ef", "#e879f9"],
  };

  if (variant === "minimal") {
    return (
      <AbsoluteFill style={{ backgroundColor: "#0a0a0f" }}>
        <div
          style={{
            position: "absolute",
            width: 900,
            height: 900,
            borderRadius: "50%",
            background: "radial-gradient(circle, #E9206312 0%, transparent 70%)",
            top: "50%",
            left: "50%",
            transform: `translate(-50%, -50%) scale(${pulse})`,
            filter: "blur(80px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(ellipse at center, transparent 40%, #0a0a0f 100%)",
          }}
        />
      </AbsoluteFill>
    );
  }

  const [color1, color2] = gradients[variant];

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0f" }}>
      {/* Primary orb */}
      <div
        style={{
          position: "absolute",
          width: 800,
          height: 800,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${color1}20 0%, transparent 70%)`,
          top: "50%",
          left: "50%",
          transform: `translate(-50%, -50%) rotate(${rotation}deg) scale(${pulse})`,
          filter: "blur(60px)",
        }}
      />
      {/* Secondary orb */}
      <div
        style={{
          position: "absolute",
          width: 600,
          height: 600,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${color2}15 0%, transparent 70%)`,
          top: "30%",
          left: "60%",
          transform: `translate(-50%, -50%) rotate(${-rotation * 0.7}deg) scale(${2 - pulse})`,
          filter: "blur(80px)",
        }}
      />
      {/* Tertiary orb */}
      <div
        style={{
          position: "absolute",
          width: 500,
          height: 500,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${color1}10 0%, transparent 70%)`,
          top: "70%",
          left: "30%",
          transform: `translate(-50%, -50%) rotate(${rotation * 0.5}deg) scale(${pulse * 0.8 + 0.2})`,
          filter: "blur(100px)",
        }}
      />
      {/* Grid overlay */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)
          `,
          backgroundSize: "60px 60px",
          opacity: interpolate(
            Math.sin(frame * 0.01),
            [-1, 1],
            [0.3, 0.7]
          ),
        }}
      />
      {/* Vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse at center, transparent 40%, #0a0a0f 100%)",
        }}
      />
    </AbsoluteFill>
  );
};
