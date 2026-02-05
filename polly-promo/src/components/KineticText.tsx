import React from "react";
import { useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";

interface KineticTextProps {
  text: string;
  startFrame: number;
  mode?: "charByChar" | "wordByWord" | "lineSlam";
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  highlightWord?: string;
  highlightColor?: string;
  charStagger?: number;
  style?: React.CSSProperties;
  wordStyle?: React.CSSProperties;
}

export const KineticText: React.FC<KineticTextProps> = ({
  text,
  startFrame,
  mode = "wordByWord",
  fontSize = 48,
  fontWeight = 900,
  color = "#f1f5f9",
  highlightWord,
  highlightColor = "#E92063",
  charStagger,
  style,
  wordStyle,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rel = frame - startFrame;

  if (rel < -5) return null;

  if (mode === "lineSlam") {
    const progress = spring({
      frame: Math.max(0, rel),
      fps,
      config: { mass: 0.5, stiffness: 120, damping: 10 },
    });
    const scale = interpolate(progress, [0, 1], [2.0, 1.0]);
    const opacity = interpolate(progress, [0, 1], [0, 1]);

    return (
      <div
        style={{
          fontSize,
          fontWeight,
          fontFamily: "Inter, system-ui, sans-serif",
          color,
          transform: `scale(${scale})`,
          opacity,
          willChange: "transform, opacity",
          ...style,
        }}
      >
        {text}
      </div>
    );
  }

  if (mode === "charByChar") {
    const stagger = charStagger ?? 1;
    const chars = text.split("");

    // Find highlight word indices
    let highlightStart = -1;
    let highlightEnd = -1;
    if (highlightWord) {
      const idx = text.toLowerCase().indexOf(highlightWord.toLowerCase());
      if (idx >= 0) {
        highlightStart = idx;
        highlightEnd = idx + highlightWord.length;
      }
    }

    return (
      <div
        style={{
          fontSize,
          fontWeight,
          fontFamily: "Inter, system-ui, sans-serif",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          willChange: "transform",
          ...style,
        }}
      >
        {chars.map((char, i) => {
          const charDelay = i * stagger;
          const charRel = rel - charDelay;
          const progress = spring({
            frame: Math.max(0, charRel),
            fps,
            config: { mass: 0.3, stiffness: 200, damping: 10 },
          });
          const opacity = charRel < 0 ? 0 : interpolate(progress, [0, 1], [0, 1]);
          const translateY = charRel < 0 ? 15 : interpolate(progress, [0, 1], [15, 0]);
          const scale = charRel < 0 ? 0.8 : interpolate(progress, [0, 1], [0.8, 1]);

          const isHighlighted = i >= highlightStart && i < highlightEnd;

          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                opacity,
                transform: `translateY(${translateY}px) scale(${scale})`,
                color: isHighlighted ? highlightColor : color,
                whiteSpace: char === " " ? "pre" : undefined,
                willChange: "transform, opacity",
              }}
            >
              {char === " " ? "\u00A0" : char}
            </span>
          );
        })}
      </div>
    );
  }

  // wordByWord (default)
  const stagger = charStagger ?? 6;
  const words = text.split(" ");

  return (
    <div
      style={{
        fontSize,
        fontWeight,
        fontFamily: "Inter, system-ui, sans-serif",
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: `0 ${fontSize * 0.3}px`,
        willChange: "transform",
        ...style,
      }}
    >
      {words.map((word, i) => {
        const wordDelay = i * stagger;
        const wordRel = rel - wordDelay;
        const progress = spring({
          frame: Math.max(0, wordRel),
          fps,
          config: { mass: 0.4, stiffness: 150, damping: 12 },
        });
        const opacity = wordRel < 0 ? 0 : interpolate(progress, [0, 1], [0, 1]);
        const translateY = wordRel < 0 ? 25 : interpolate(progress, [0, 1], [25, 0]);

        const isHighlighted =
          highlightWord &&
          word.toLowerCase().replace(/[.,!?]/, "") ===
            highlightWord.toLowerCase();

        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity,
              transform: `translateY(${translateY}px)`,
              color: isHighlighted ? highlightColor : color,
              willChange: "transform, opacity",
              ...wordStyle,
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};
