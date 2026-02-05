import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  spring,
  interpolate,
  Img,
  staticFile,
} from "remotion";
import { NoiseBg } from "../components/NoiseBg";

const SCREENSHOTS = [
  { img: "ss_home.png", label: "Natural language queries" },
  { img: "ss_results.png", label: "Instant error detection" },
  { img: "ss_spans.png", label: "Trace analysis" },
  { img: "ss_chart.png", label: "Visual insights" },
  { img: "ss_sql.png", label: "Deep SQL queries" },
];

const DURATION_EACH = 30;

export const ScreenshotShowcase: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Determine which screenshot is active
  const activeIndex = Math.min(
    Math.floor(frame / DURATION_EACH),
    SCREENSHOTS.length - 1,
  );
  const relFrame = frame - activeIndex * DURATION_EACH;

  const shot = SCREENSHOTS[activeIndex];

  // Entrance spring
  const enterProgress = spring({
    frame: relFrame,
    fps,
    config: { mass: 0.3, stiffness: 160, damping: 14 },
  });
  const imgScale = interpolate(enterProgress, [0, 1], [0.93, 1]);
  const imgY = interpolate(enterProgress, [0, 1], [15, 0]);

  // Fade in
  const fadeIn = interpolate(relFrame, [0, 3], [0, 1], {
    extrapolateRight: "clamp",
  });
  // Fade out (only if not the last screenshot)
  const isLast = activeIndex === SCREENSHOTS.length - 1;
  const fadeOut = isLast
    ? 1
    : interpolate(relFrame, [DURATION_EACH - 3, DURATION_EACH], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
  const opacity = Math.min(fadeIn, fadeOut);

  // Label
  const labelOpacity = interpolate(relFrame, [2, 6], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Counter dots
  const dotSize = 6;
  const dotGap = 12;

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0f" }}>
      <NoiseBg speed={0.012} color="#E92063" baseOpacity={0.1} circleRadius={2} maxOffset={20} />

      {/* Subtle vignette */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 40%, rgba(0, 0, 0, 0.4) 100%)",
        }}
      />

      {/* Label above screenshot */}
      <div
        style={{
          position: "absolute",
          top: 55,
          left: 0,
          right: 0,
          textAlign: "center",
          fontSize: 26,
          fontWeight: 700,
          fontFamily: "Inter, system-ui, sans-serif",
          color: "#E92063",
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          opacity: labelOpacity * opacity,
          zIndex: 2,
        }}
      >
        {shot.label}
      </div>

      {/* Hero screenshot */}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          opacity,
        }}
      >
        <div
          style={{
            transform: `translateY(${imgY}px) scale(${imgScale})`,
            borderRadius: 16,
            overflow: "hidden",
            boxShadow:
              "0 25px 80px rgba(0, 0, 0, 0.6), 0 0 40px rgba(233, 32, 99, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            marginTop: 30,
          }}
        >
          <Img
            src={staticFile(shot.img)}
            style={{
              width: 1500,
              height: "auto",
              display: "block",
            }}
          />
        </div>
      </AbsoluteFill>

      {/* Progress dots */}
      <div
        style={{
          position: "absolute",
          bottom: 50,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          gap: dotGap,
          zIndex: 2,
        }}
      >
        {SCREENSHOTS.map((_, i) => (
          <div
            key={i}
            style={{
              width: dotSize,
              height: dotSize,
              borderRadius: "50%",
              background: i === activeIndex ? "#E92063" : "rgba(255, 255, 255, 0.2)",
              transition: "background 0.1s",
            }}
          />
        ))}
      </div>
    </AbsoluteFill>
  );
};
