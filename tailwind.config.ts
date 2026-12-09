import type { Config } from "tailwindcss";

/**
 * Greenlight palette — warm, natural, low-glare.
 * The built-in Tailwind hues are deliberately re-mapped to earthy equivalents so
 * every existing utility class lands in the brand palette:
 *   emerald → moss (primary)   rose → clay      amber → honey
 *   sky     → water            violet → plum    ink  → warm stone / linen
 */
const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
      colors: {
        // warm stone / linen — the canvas
        ink: {
          50: "#faf8f5",
          100: "#f3efe8",
          200: "#e6dfd4",
          300: "#d2c8b9",
          400: "#ab9f8c",
          500: "#857a68",
          600: "#6a6153",
          700: "#534c41",
          800: "#3a362e",
          900: "#272420",
          950: "#1a1815",
        },
        // moss — primary / success
        emerald: {
          50: "#f1f6f0",
          100: "#dfeadd",
          200: "#c2d8bf",
          300: "#9bbf98",
          400: "#74a271",
          500: "#558a53",
          600: "#416f42",
          700: "#355a36",
          800: "#2c482d",
          900: "#243b26",
          950: "#112013",
        },
        // clay / terracotta — failures, destructive
        rose: {
          50: "#fdf4f1",
          100: "#f8e4dc",
          200: "#f0c8b9",
          300: "#e3a48d",
          400: "#d27d60",
          500: "#c05c3e",
          600: "#a74831",
          700: "#8a3a28",
          800: "#713124",
          900: "#5e2c21",
          950: "#33150e",
        },
        // honey / ochre — blocked, warnings
        amber: {
          50: "#fdf8ec",
          100: "#f9edcd",
          200: "#f2d998",
          300: "#e8bf61",
          400: "#dda53a",
          500: "#c98a22",
          600: "#ad6b1b",
          700: "#8b501a",
          800: "#73401b",
          900: "#613619",
          950: "#381c0a",
        },
        // water — in progress, info
        sky: {
          50: "#f1f6f8",
          100: "#ddebf0",
          200: "#bed7e0",
          300: "#95bac9",
          400: "#6998ad",
          500: "#4d7d94",
          600: "#40667d",
          700: "#385567",
          800: "#344957",
          900: "#2e3f4b",
          950: "#1b2831",
        },
        // plum — skipped
        violet: {
          50: "#f8f5f9",
          100: "#eee8f1",
          200: "#ded2e3",
          300: "#c5b3ce",
          400: "#a88db4",
          500: "#8e6f9c",
          600: "#765982",
          700: "#624a6a",
          800: "#533e59",
          900: "#47374c",
          950: "#2c2031",
        },
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.25rem",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(60,48,32,.05), 0 2px 8px -2px rgba(60,48,32,.08)",
        pop: "0 12px 40px -8px rgba(48,38,24,.22), 0 2px 8px rgba(48,38,24,.08)",
        inset: "inset 0 1px 0 rgba(255,255,255,.6)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        grow: {
          from: { transform: "scale(.94)", opacity: "0" },
          to: { transform: "scale(1)", opacity: "1" },
        },
      },
      animation: {
        "fade-in": "fade-in .18s ease-out",
        grow: "grow .18s cubic-bezier(.2,.9,.3,1.2)",
      },
    },
  },
  plugins: [],
};

export default config;
