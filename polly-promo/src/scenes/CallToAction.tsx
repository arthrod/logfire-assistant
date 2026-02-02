import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { GradientBackground } from "../components/GradientBackground";
import { KineticText } from "../components/KineticText";

export const CallToAction: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Logo
  const logoProgress = spring({
    frame,
    fps,
    config: { mass: 0.8, stiffness: 50, damping: 10 },
  });

  // Title
  const titleDelay = 15;
  const titleProgress = spring({
    frame: Math.max(0, frame - titleDelay),
    fps,
    config: { mass: 0.6, stiffness: 80, damping: 14 },
  });

  // CTA line
  const ctaDelay = 40;
  const ctaProgress = spring({
    frame: Math.max(0, frame - ctaDelay),
    fps,
    config: { mass: 0.5, stiffness: 90, damping: 14 },
  });

  // GitHub URL
  const urlDelay = 60;
  const urlProgress = spring({
    frame: Math.max(0, frame - urlDelay),
    fps,
    config: { mass: 0.4, stiffness: 100, damping: 14 },
  });

  // License badge
  const badgeDelay = 80;
  const badgeOpacity = interpolate(frame - badgeDelay, [0, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Vstorm
  const vstormDelay = 100;
  const vstormOpacity = interpolate(frame - vstormDelay, [0, 25], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Glow pulse
  const glowPulse = Math.sin(frame * 0.05) * 0.3 + 0.7;

  // Particle-like dots
  const dots = Array.from({ length: 20 }, (_, i) => ({
    x: Math.sin(i * 1.7 + frame * 0.015) * 400 + 960,
    y: Math.cos(i * 2.3 + frame * 0.012) * 300 + 540,
    size: 2 + Math.sin(i * 3.1 + frame * 0.03) * 1.5,
    opacity: 0.1 + Math.sin(i * 0.8 + frame * 0.02) * 0.08,
  }));

  return (
    <AbsoluteFill>
      <GradientBackground variant="dramatic" pulseSpeed={0.025} />

      {/* Floating particles */}
      {dots.map((dot, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: dot.x,
            top: dot.y,
            width: dot.size,
            height: dot.size,
            borderRadius: "50%",
            background: i % 2 === 0 ? "#d946ef" : "#a855f7",
            opacity: dot.opacity,
            filter: "blur(1px)",
          }}
        />
      ))}

      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <div style={{ textAlign: "center", zIndex: 10 }}>
          {/* Logo */}
          <div
            style={{
              opacity: logoProgress,
              transform: `scale(${interpolate(logoProgress, [0, 1], [0.5, 1])})`,
              marginBottom: 28,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: 80,
                height: 80,
                borderRadius: 20,
                background: "linear-gradient(135deg, #E92063, #b8174d)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: `0 0 ${30 + glowPulse * 25}px rgba(233, 32, 99, ${glowPulse * 0.4})`,
              }}
            >
              <svg width="44" height="44" viewBox="0 0 56 56" fill="none">
                <path
                  d="M28 6C28 6 18 18 18 28C18 33.5 22.5 38 28 38C33.5 38 38 33.5 38 28C38 18 28 6 28 6Z"
                  fill="white"
                  opacity="0.9"
                />
                <path
                  d="M28 18C28 18 22 26 22 30C22 33.3 24.7 36 28 36C31.3 36 34 33.3 34 30C34 26 28 18 28 18Z"
                  fill="#E92063"
                  opacity="0.7"
                />
                <circle cx="40" cy="12" r="3" fill="white" opacity="0.8" />
                <line x1="40" y1="7" x2="40" y2="17" stroke="white" strokeWidth="1" opacity="0.5" />
                <line x1="35" y1="12" x2="45" y2="12" stroke="white" strokeWidth="1" opacity="0.5" />
              </svg>
            </div>
          </div>

          {/* Title — kinetic word-by-word */}
          <KineticText
            text="Logfire AI Assistant"
            startFrame={15}
            mode="wordByWord"
            fontSize={64}
            fontWeight={900}
            highlightWord="Assistant"
            highlightColor="#d946ef"
            charStagger={6}
            style={{ letterSpacing: "-0.04em", lineHeight: 1.15 }}
          />

          {/* CTA */}
          <div
            style={{
              opacity: ctaProgress,
              transform: `translateY(${interpolate(ctaProgress, [0, 1], [15, 0])}px)`,
              marginTop: 24,
            }}
          >
            <span
              style={{
                fontSize: 34,
                fontWeight: 600,
                fontFamily: "Inter, system-ui, sans-serif",
                letterSpacing: "-0.02em",
              }}
            >
              <span style={{ color: "#a0a0b0" }}>Debug </span>
              <span
                style={{
                  background: "linear-gradient(135deg, #E92063, #ff4081)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                10x faster
              </span>
              <span style={{ color: "#a0a0b0" }}>. Start today.</span>
            </span>
          </div>

          {/* Divider */}
          <div
            style={{
              width: interpolate(
                Math.max(0, frame - 55),
                [0, 30],
                [0, 350],
                { extrapolateRight: "clamp" }
              ),
              height: 1,
              background: "linear-gradient(90deg, transparent, #E92063, transparent)",
              margin: "28px auto",
              opacity: interpolate(frame - 55, [0, 20], [0, 0.5], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          />

          {/* GitHub URL */}
          <div
            style={{
              opacity: urlProgress,
              transform: `translateY(${interpolate(urlProgress, [0, 1], [10, 0])}px)`,
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 12,
                background: "rgba(255, 255, 255, 0.04)",
                border: "1px solid rgba(255, 255, 255, 0.1)",
                borderRadius: 12,
                padding: "14px 28px",
              }}
            >
              {/* GitHub icon */}
              <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
              </svg>
              <span
                style={{
                  fontSize: 22,
                  fontFamily: "JetBrains Mono, monospace",
                  color: "white",
                  fontWeight: 500,
                }}
              >
                github.com/vstorm-co/logfire-assistant
              </span>
            </div>
          </div>

          {/* License badges */}
          <div
            style={{
              marginTop: 24,
              display: "flex",
              justifyContent: "center",
              gap: 16,
              opacity: badgeOpacity,
            }}
          >
            <span
              style={{
                fontSize: 15,
                color: "#6b7280",
                fontFamily: "Inter, system-ui, sans-serif",
                background: "rgba(255, 255, 255, 0.04)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: 8,
                padding: "8px 16px",
              }}
            >
              MIT Licensed
            </span>
            <span
              style={{
                fontSize: 15,
                color: "#6b7280",
                fontFamily: "Inter, system-ui, sans-serif",
                background: "rgba(255, 255, 255, 0.04)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: 8,
                padding: "8px 16px",
              }}
            >
              Open Source
            </span>
            <span
              style={{
                fontSize: 15,
                color: "#6b7280",
                fontFamily: "Inter, system-ui, sans-serif",
                background: "rgba(255, 255, 255, 0.04)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: 8,
                padding: "8px 16px",
              }}
            >
              Chrome Extension
            </span>
          </div>

          {/* Vstorm branding */}
          <div
            style={{
              marginTop: 32,
              opacity: vstormOpacity,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
            }}
          >
            <span
              style={{
                fontSize: 16,
                color: "#4b5563",
                fontFamily: "Inter, system-ui, sans-serif",
                fontWeight: 400,
              }}
            >
              Built by
            </span>
            <span
              style={{
                fontSize: 18,
                color: "#d946ef",
                fontFamily: "Inter, system-ui, sans-serif",
                fontWeight: 700,
                letterSpacing: "-0.01em",
              }}
            >
              Vstorm
            </span>
            <span
              style={{
                fontSize: 14,
                color: "#4b5563",
                fontFamily: "Inter, system-ui, sans-serif",
              }}
            >
              — AI tooling for modern development
            </span>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
