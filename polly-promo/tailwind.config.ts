import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: "#0a0a0f",
          surface: "#12121a",
          elevated: "#1a1a2e",
        },
        primary: {
          DEFAULT: "#E92063",
          light: "#ff4081",
          dark: "#b8174d",
        },
        secondary: {
          DEFAULT: "#009688",
          light: "#00bfa5",
        },
        accent: {
          blue: "#61DAFB",
          purple: "#8b5cf6",
          amber: "#f59e0b",
        },
        muted: "#6b7280",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
