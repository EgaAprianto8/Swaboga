export type ThemeMode = "dark" | "light";

export interface SwabogaPalette {
  mode: ThemeMode;
  bg: string;
  backdrop: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  separator: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  onTint: string;
  accent: string;
  accentBright: string;
  accentSoft: string;
  accentText: string;
  protein: string;
  carbs: string;
  fat: string;
  water: string;
  streak: string;
  streakSoft: string;
  danger: string;
  dangerSoft: string;
  track: string;
}

export const PALETTES: Record<ThemeMode, SwabogaPalette> = {
  dark: {
    mode: "dark",
    bg: "#0B0E14",
    backdrop: "#05070A",
    surface: "#131822",
    surfaceElevated: "#1B2230",
    border: "rgba(255, 255, 255, 0.08)",
    separator: "rgba(255, 255, 255, 0.09)",
    text: "#F3F4F6",
    textMuted: "#9CA3AF",
    textSubtle: "#6B7280",
    onTint: "#052E16",
    accent: "#22C55E",
    accentBright: "#4ADE80",
    accentSoft: "rgba(34, 197, 94, 0.14)",
    accentText: "#4ADE80",
    protein: "#38BDF8",
    carbs: "#F59E0B",
    fat: "#A855F7",
    water: "#0EA5E9",
    streak: "#FB923C",
    streakSoft: "rgba(251, 146, 60, 0.16)",
    danger: "#F87171",
    dangerSoft: "rgba(248, 113, 113, 0.16)",
    track: "rgba(255, 255, 255, 0.09)",
  },
  light: {
    mode: "light",
    bg: "#F4F5F7",
    backdrop: "#E5E7EB",
    surface: "#FFFFFF",
    surfaceElevated: "#F0F2F5",
    border: "rgba(17, 24, 39, 0.08)",
    separator: "rgba(17, 24, 39, 0.09)",
    text: "#111827",
    textMuted: "#4B5563",
    textSubtle: "#6B7280",
    onTint: "#FFFFFF",
    accent: "#16A34A",
    accentBright: "#15803D",
    accentSoft: "rgba(22, 163, 74, 0.10)",
    accentText: "#15803D",
    protein: "#0284C7",
    carbs: "#D97706",
    fat: "#9333EA",
    water: "#0284C7",
    streak: "#EA580C",
    streakSoft: "rgba(234, 88, 12, 0.12)",
    danger: "#DC2626",
    dangerSoft: "rgba(220, 38, 38, 0.10)",
    track: "#E5E7EB",
  },
};
