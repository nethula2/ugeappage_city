export const THEME = {
  colors: {
    bg: "#000000",
    surface: "#0A0A0A",
    raised: "#121212",
    border: "#1F1F1F",
    borderSubtle: "#2A2A2A",
    textPrimary: "#F5F5F5",
    textSecondary: "#8A8A8A",
    textMuted: "#555555",
    gold: "#C9A24B",
    goldHover: "#D6B25E",
    danger: "#B3261E",
    success: "#2E7D4F",
  },
  playerColors: [
    "#A63A3A", // Crimson
    "#4A6B8A", // Steel Blue
    "#5A7247", // Olive
    "#B5893A", // Amber
  ],
  radii: {
    sm: "4px",
    md: "6px",
    lg: "8px",
  },
  fonts: {
    display: "var(--font-display), Georgia, serif",
    sans: "var(--font-sans), system-ui, sans-serif",
    mono: "var(--font-mono), ui-monospace, monospace",
  },
} as const;
