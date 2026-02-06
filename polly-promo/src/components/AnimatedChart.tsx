import React from "react";
import { useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";

interface BarData {
  label: string;
  value: number;
  color: string;
}

interface AnimatedChartProps {
  data: BarData[];
  startFrame: number;
  width?: number;
  height?: number;
  title?: string;
}

export const AnimatedChart: React.FC<AnimatedChartProps> = ({
  data,
  startFrame,
  width = 500,
  height = 300,
  title,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const relativeFrame = frame - startFrame;

  if (relativeFrame < 0) return null;

  const containerOpacity = interpolate(relativeFrame, [0, 15], [0, 1], {
    extrapolateRight: "clamp",
  });

  const maxValue = Math.max(...data.map((d) => d.value));
  const barWidth = (width - 80) / data.length - 12;
  const chartHeight = height - 80;

  return (
    <div
      style={{
        opacity: containerOpacity,
        width,
        height,
        background: "rgba(12, 12, 20, 0.9)",
        border: "1px solid rgba(255, 255, 255, 0.06)",
        borderRadius: 14,
        padding: 24,
        boxShadow: "0 20px 50px rgba(0, 0, 0, 0.4)",
      }}
    >
      {title && (
        <div
          style={{
            fontSize: 14,
            color: "#6b7280",
            marginBottom: 16,
            fontFamily: "Inter, system-ui, sans-serif",
            fontWeight: 500,
          }}
        >
          {title}
        </div>
      )}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          gap: 12,
          height: chartHeight,
          paddingTop: 10,
        }}
      >
        {data.map((bar, i) => {
          const barDelay = startFrame + 10 + i * 6;
          const barRelative = frame - barDelay;

          const barProgress =
            barRelative > 0
              ? spring({
                  frame: barRelative,
                  fps,
                  config: { mass: 0.8, stiffness: 60, damping: 12 },
                })
              : 0;

          const barHeight = (bar.value / maxValue) * (chartHeight - 30);
          const currentHeight = barHeight * barProgress;

          return (
            <div
              key={i}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 8,
              }}
            >
              {/* Value label */}
              <div
                style={{
                  fontSize: 12,
                  color: bar.color,
                  fontWeight: 600,
                  fontFamily: "JetBrains Mono, monospace",
                  opacity: barProgress,
                }}
              >
                {Math.round(bar.value * barProgress)}ms
              </div>
              {/* Bar */}
              <div
                style={{
                  width: barWidth,
                  height: currentHeight,
                  background: `linear-gradient(to top, ${bar.color}90, ${bar.color})`,
                  borderRadius: "6px 6px 2px 2px",
                  boxShadow: `0 0 20px ${bar.color}30`,
                  minHeight: 2,
                }}
              />
              {/* Label */}
              <div
                style={{
                  fontSize: 11,
                  color: "#6b7280",
                  fontFamily: "Inter, system-ui, sans-serif",
                  textAlign: "center",
                  width: barWidth + 10,
                  opacity: barProgress,
                }}
              >
                {bar.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
