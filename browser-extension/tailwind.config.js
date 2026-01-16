/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,html}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-family)"],
        mono: ["var(--font-code)"],
      },
      colors: {
        // Logfire-inspired dark theme colors
        logfire: {
          // Backgrounds
          bg: {
            primary: "#0d0d0d",
            secondary: "#141414",
            tertiary: "#1a1a1a",
            hover: "#1f1f1f",
            active: "#262626",
          },
          // Text
          text: {
            primary: "#fafafa",
            secondary: "#a1a1a1",
            muted: "#6b6b6b",
          },
          // Accent colors from Logfire UI
          cyan: "#22d3ee", // Span indicators
          teal: "#2dd4bf",
          green: "#4ade80", // LLM badges
          purple: "#a855f7", // Charts
          magenta: "#e879f9",
          orange: "#f97316", // Pydantic brand
          amber: "#fbbf24",
          red: "#ef4444", // Errors
          // Borders
          border: {
            DEFAULT: "#262626",
            subtle: "#1f1f1f",
            strong: "#333333",
          },
        },
        // Pydra/Pydantic brand colors
        pydra: {
          50: "#fef7ee",
          100: "#fdedd3",
          200: "#fad7a5",
          300: "#f6ba6d",
          400: "#f19333",
          500: "#ee7711", // Primary orange
          600: "#df5d08",
          700: "#b94409",
          800: "#93360f",
          900: "#782f10",
        },
        // CSS variable references
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
      },
      fontSize: {
        "2xs": ["0.625rem", { lineHeight: "0.875rem" }],
      },
      animation: {
        "fade-in": "fadeIn 0.2s ease-out",
        "slide-in": "slideIn 0.3s ease-out",
        "pulse-slow": "pulse 2s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideIn: {
          "0%": { transform: "translateX(100%)" },
          "100%": { transform: "translateX(0)" },
        },
      },
    },
  },
  plugins: [],
};
