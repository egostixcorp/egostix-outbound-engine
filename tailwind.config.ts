import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
      colors: {
        egostix: {
          slate: "#0f172a",
          dark: "#090d16",
          body: "#1e293b",
          muted: "#64748b",
          light: "#f8fafc",
          border: "#e2e8f0",
          "border-dark": "#334155",
          blue: "#2563eb",
          "blue-hover": "#1d4ed8",
          gold: "#b45309",
          emerald: "#16a34a",
          amber: "#d97706",
          rose: "#e11d48",
        },
      },
    },
  },
  plugins: [],
};

export default config;
