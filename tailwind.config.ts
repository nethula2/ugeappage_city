import type { Config } from "tailwindcss";

export default {
  content: [
    "./app/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "var(--bg)",
        surface: "var(--surface)",
        raised: "var(--raised)",
        hairline: "var(--border)",
        gold: "var(--gold)",
        danger: "var(--danger)",
        success: "var(--success)",
        ink: {
          primary: "var(--text-primary)",
          secondary: "var(--text-secondary)",
          muted: "var(--text-muted)"
        }
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"]
      },
      borderRadius: {
        card: "8px",
        control: "6px"
      }
    }
  },
  plugins: []
} satisfies Config;
