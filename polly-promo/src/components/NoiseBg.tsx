import React from "react";
import { noise3D } from "@remotion/noise";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";

interface NoiseBgProps {
  speed?: number;
  circleRadius?: number;
  maxOffset?: number;
  rows?: number;
  cols?: number;
  color?: string;
  baseOpacity?: number;
}

export const NoiseBg: React.FC<NoiseBgProps> = ({
  speed = 0.01,
  circleRadius = 3,
  maxOffset = 30,
  rows = 10,
  cols = 15,
  color = "#E92063",
  baseOpacity = 0.15,
}) => {
  const frame = useCurrentFrame();
  const { height, width } = useVideoConfig();

  const overscan = 100;

  return (
    <AbsoluteFill style={{ zIndex: 0, pointerEvents: "none" }}>
      <svg width={width} height={height}>
        {new Array(cols).fill(0).map((_, i) =>
          new Array(rows).fill(0).map((__, j) => {
            const x = i * ((width + overscan) / cols);
            const y = j * ((height + overscan) / rows);
            const px = i / cols;
            const py = j / rows;
            const dx = noise3D("x", px, py, frame * speed) * maxOffset;
            const dy = noise3D("y", px, py, frame * speed) * maxOffset;
            const opacity = interpolate(
              noise3D("opacity", i, j, frame * speed),
              [-1, 1],
              [0, baseOpacity],
            );

            return (
              <circle
                key={`${i}-${j}`}
                cx={x + dx}
                cy={y + dy}
                r={circleRadius}
                fill={color}
                opacity={opacity}
              />
            );
          }),
        )}
      </svg>
    </AbsoluteFill>
  );
};
