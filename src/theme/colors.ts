export type ThemeMode = "dark" | "light";

export interface SwabogaPalette {
  mode: ThemeMode;
  bg: string;
  backdrop: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  separator: string;
  inputBorder: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  onTint: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  protein: string;
  carbs: string;
  fat: string;
  water: string;
  waterFill: string;
  waterCard: string;
  danger: string;
  dangerSoft: string;
  track: string;
  /** Solid green behind the Beranda and Profil headers. */
  head: string;
  /** Yellow panel for the one highlighted block on a screen. */
  panel: string;
  /** On-target range behind the calorie chart. */
  band: string;
  onTarget: string;
  overTarget: string;
  logged: string;
  underweight: string;
  toast: string;
}

export const PALETTES: Record<ThemeMode, SwabogaPalette> = {
  dark: {
    mode: "dark",
    bg: "#13241C",
    backdrop: "#0C1812",
    surface: "#1C3328",
    surfaceElevated: "#29453A",
    border: "#2C473A",
    separator: "#2C473A",
    inputBorder: "#4A6859",
    text: "#F1F6EE",
    textMuted: "#A9BDB0",
    textSubtle: "#93A99C",
    onTint: "#12301F",
    accent: "#CDEB8B",
    accentSoft: "#29453A",
    accentText: "#CDEB8B",
    protein: "#FF9A76",
    carbs: "#F7C948",
    fat: "#C4B5FD",
    water: "#8CC4F2",
    waterFill: "#5AA9EA",
    waterCard: "#1D3E55",
    danger: "#FF9C86",
    dangerSoft: "#4A2A24",
    track: "#2C473A",
    head: "#0B4830",
    panel: "#4A4320",
    band: "#2B5240",
    onTarget: "#3E9B5F",
    overTarget: "#D9472B",
    logged: "#6F8D7C",
    underweight: "#6FA3CB",
    toast: "#2F5143",
  },
  light: {
    mode: "light",
    bg: "#EEF3EC",
    backdrop: "#DCE5DB",
    surface: "#FFFFFF",
    surfaceElevated: "#E0EBDD",
    border: "#DCE5DB",
    separator: "#DCE5DB",
    inputBorder: "#C3D0C4",
    text: "#10261B",
    textMuted: "#4F6257",
    textSubtle: "#5F7267",
    onTint: "#FFFFFF",
    accent: "#0E5A3C",
    accentSoft: "#E0EBDD",
    accentText: "#0E5A3C",
    protein: "#E8693F",
    carbs: "#E3A51A",
    fat: "#7C5CD6",
    water: "#2F74B5",
    waterFill: "#5AA9EA",
    waterCard: "#D3E8F8",
    danger: "#B3301A",
    dangerSoft: "#F8E0D9",
    track: "#DCE5DB",
    head: "#0E5A3C",
    panel: "#FBE7A6",
    band: "#CFE3C6",
    onTarget: "#2E8B4F",
    overTarget: "#D9472B",
    logged: "#9DB8A6",
    underweight: "#8DBBE0",
    toast: "#10261B",
  },
};

/** Colours used on the green header, the same in light and dark mode. */
export const ON_HEAD = {
  text: "#FFFFFF",
  muted: "#C9DDD0",
  track: "rgba(255, 255, 255, 0.17)",
  highlight: "#CDEB8B",
  onHighlight: "#0E5A3C",
  protein: "#FF9A76",
  carbs: "#F7C948",
  fat: "#C4B5FD",
} as const;

/** Colours used over the camera picture. */
export const CAMERA = {
  bg: "#10261B",
  text: "#FFFFFF",
  muted: "#A9BDB0",
  border: "#6F8A7C",
  highlight: "#CDEB8B",
  onHighlight: "#10261B",
} as const;
