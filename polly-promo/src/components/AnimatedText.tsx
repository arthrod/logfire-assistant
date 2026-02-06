import React from "react";
import {
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";

interface AnimatedTextProps {
  text: string;
  startFrame?: number;
  className?: string;
  typewriter?: boolean;
  fadeUp?: boolean;
  springConfig?: { mass?: number; stiffness?: number; damping?: number };
}

export const AnimatedText: React.FC<AnimatedTextProps> = ({
  text,
  startFrame = 0,
  className = "",
  typewriter = false,
  fadeUp = false,
  springConfig = { mass: 0.5, stiffness: 100, damping: 15 },
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const relativeFrame = frame - startFrame;

  if (relativeFrame < 0) return null;

  if (typewriter) {
    const charsToShow = Math.floor(relativeFrame * 0.8);
    const displayText = text.slice(0, Math.min(charsToShow, text.length));
    const showCursor = relativeFrame % 16 < 10;

    return (
      <span className={className}>
        {displayText}
        {charsToShow < text.length && (
          <span
            style={{ opacity: showCursor ? 1 : 0 }}
            className="text-primary"
          >
            |
          </span>
        )}
      </span>
    );
  }

  if (fadeUp) {
    const progress = spring({
      frame: relativeFrame,
      fps,
      config: springConfig,
    });

    const opacity = interpolate(progress, [0, 1], [0, 1]);
    const translateY = interpolate(progress, [0, 1], [30, 0]);

    return (
      <span
        className={className}
        style={{
          opacity,
          transform: `translateY(${translateY}px)`,
          display: "inline-block",
        }}
      >
        {text}
      </span>
    );
  }

  const opacity = interpolate(relativeFrame, [0, 20], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <span className={className} style={{ opacity }}>
      {text}
    </span>
  );
};

interface StaggeredWordsProps {
  text: string;
  startFrame?: number;
  staggerDelay?: number;
  className?: string;
  wordClassName?: string;
}

export const StaggeredWords: React.FC<StaggeredWordsProps> = ({
  text,
  startFrame = 0,
  staggerDelay = 4,
  className = "",
  wordClassName = "",
}) => {
  const words = text.split(" ");

  return (
    <span className={className}>
      {words.map((word, i) => (
        <React.Fragment key={i}>
          <AnimatedText
            text={word}
            startFrame={startFrame + i * staggerDelay}
            fadeUp
            className={wordClassName}
          />
          {i < words.length - 1 && " "}
        </React.Fragment>
      ))}
    </span>
  );
};
