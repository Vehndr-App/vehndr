// Brand colors — clay-friendly, gender-neutral
// Primary = logo blue; secondary = logo gold. Token keys kept for compatibility.

export const brand = {
  // Primary — logo blue (key name "violet" kept for compatibility)
  violet: {
    50: "#F0F9FF",
    100: "#E0F2FE",
    200: "#BAE6FD",
    300: "#7DD3FC",
    400: "#38BDF8",
    500: "#2AA9FF",
    600: "#1490E6",
    700: "#0B74C4",
    800: "#075985",
    900: "#0C4A6E",
  },

  // Secondary — logo orange/gold (key name "magenta" kept for compatibility)
  magenta: {
    50: "#FFF8EB",
    100: "#FFEDD5",
    200: "#FED7AA",
    300: "#FDBA74",
    400: "#FB923C",
    500: "#FFC24B",
    600: "#EA8A1A",
    700: "#C26A0A",
    800: "#9A550C",
    900: "#7C450D",
  },

  // Accent colors
  accent: {
    coral: {
      500: "#FF6B6B",
      600: "#EE5A5A",
    },
    mint: {
      500: "#10B981",
      600: "#059669",
    },
    amber: {
      500: "#FFC24B",
      600: "#D97706",
    },
  },

  // Neutral - Warm Grays (not cool grays)
  neutral: {
    white: "#FFFFFF",
    offWhite: "#FAFAFA",
    cream: "#FFF9F0",
    50: "#FAFAF9",
    100: "#F5F5F4",
    200: "#E7E5E4",
    300: "#D6D3D1",
    400: "#A8A29E",
    500: "#78716C",
    600: "#57534E",
    700: "#44403C",
    800: "#292524",
    900: "#1C1917",
  },

  // Semantic colors
  semantic: {
    success: "#22C55E",
    warning: "#FFC24B",
    error: "#EF4444",
    info: "#2AA9FF",
  },

  // Logo pink + soft purple (use sparingly in UI)
  pink: {
    50: "#FFF5FA",
    100: "#FFE3F2",
    400: "#FF9FD6",
    500: "#FF4BB1",
    600: "#E8329A",
  },
  purple: {
    50: "#F6F3FF",
    100: "#EDE7FF",
    400: "#A78BFA",
    500: "#8B6CF7",
    600: "#6D4DE8",
  },

  // Gradients (as CSS values)
  gradients: {
    primary: "linear-gradient(135deg, #2AA9FF 0%, #8B6CF7 32%, #FF4BB1 66%, #FFC24B 100%)",
    secondary: "linear-gradient(135deg, #38BDF8 0%, #A78BFA 50%, #FB923C 100%)",
    warm: "linear-gradient(180deg, #FFFBF5 0%, #F5F5F4 100%)",
    cool: "linear-gradient(180deg, #F0F9FF 0%, #EDE7FF 40%, #FFF8EB 100%)",
    sunset: "linear-gradient(135deg, #FF4BB1 0%, #FFC24B 55%, #FB923C 100%)",
  },

  // Semantic mappings for convenience
  primary: "#1490E6", // logo blue (links/buttons)
  secondary: "#EA8A1A", // logo orange
  accentPink: "#FF4BB1",
  accentPurple: "#8B6CF7",
  background: "#FAFAF9", // neutral-50
  surface: "#FFFFFF",
  text: "#1C1917", // neutral-900
  textMuted: "#78716C", // neutral-500
};

// Shadow tokens
export const shadows = {
  sm: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
  md: "0 4px 6px -1px rgba(0, 0, 0, 0.07), 0 2px 4px -2px rgba(0, 0, 0, 0.05)",
  lg: "0 10px 15px -3px rgba(0, 0, 0, 0.08), 0 4px 6px -4px rgba(0, 0, 0, 0.05)",
  xl: "0 20px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04)",
  card: "0 2px 8px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.04)",
  cardHover: "0 8px 24px rgba(0, 0, 0, 0.1), 0 2px 8px rgba(0, 0, 0, 0.06)",
  colored: "0 8px 32px rgba(42, 169, 255, 0.22)",
  button: "0 4px 12px rgba(42, 169, 255, 0.28)",
};

// Border radius tokens
export const radii = {
  sm: "4px",
  md: "8px",
  lg: "12px",
  xl: "16px",
  "2xl": "20px",
  "3xl": "24px",
  full: "9999px",
};

// Typography
export const typography = {
  fontFamily: {
    display: "var(--font-cabinet), system-ui, sans-serif",
    body: "var(--font-jakarta), system-ui, sans-serif",
  },
  fontSize: {
    h1: "32px",
    h2: "24px",
    h3: "20px",
    h4: "18px",
    bodyLarge: "16px",
    bodyMedium: "14px",
    bodySmall: "12px",
    caption: "11px",
  },
};

export default brand;
