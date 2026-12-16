import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Consolas",
          "monospace",
        ],
      },
      keyframes: {
        floatSlow: {
          "0%, 100%": { transform: "translate3d(0px, 0px, 0)" },
          "50%": { transform: "translate3d(18px, -8px, 0)" },
        },
        driftMist: {
          "0%": { transform: "translate3d(-4%, 0, 0)" },
          "50%": { transform: "translate3d(4%, -4px, 0)" },
          "100%": { transform: "translate3d(-4%, 0, 0)" },
        },
        twinkle: {
          "0%, 100%": { opacity: "0.25", transform: "scale(0.9)" },
          "50%": { opacity: "0.95", transform: "scale(1.15)" },
        },
        auroraPulse: {
          "0%, 100%": { opacity: "0.35", transform: "translateX(-3%) scaleY(1)" },
          "50%": { opacity: "0.65", transform: "translateX(3%) scaleY(1.06)" },
        },
        fadeSlideUp: {
          "0%": { opacity: "0", transform: "translateY(18px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "float-slow": "floatSlow 18s ease-in-out infinite",
        "drift-mist": "driftMist 24s ease-in-out infinite",
        twinkle: "twinkle 4.5s ease-in-out infinite",
        aurora: "auroraPulse 14s ease-in-out infinite",
        "fade-slide-up": "fadeSlideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards",
      },
    },
  },
  plugins: [],
};

export default config;
