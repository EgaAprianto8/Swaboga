import { Color } from "expo-router";
import { Platform, useColorScheme } from "react-native";

export const colors = {
  label: Platform.select({
    ios: Color.ios.label,
    android: Color.android.dynamic.onSurface,
    default: "#111827",
  })!,
  secondaryLabel: Platform.select({
    ios: Color.ios.secondaryLabel,
    android: Color.android.dynamic.onSurfaceVariant,
    default: "#4B5563",
  })!,
  separator: Platform.select({
    ios: Color.ios.separator,
    android: Color.android.dynamic.outlineVariant,
    default: "#E5E7EB",
  })!,
  systemBackground: Platform.select({
    ios: Color.ios.systemBackground,
    android: Color.android.dynamic.surface,
    default: "#F3F4F6",
  })!,
  secondarySystemBackground: Platform.select({
    ios: Color.ios.secondarySystemBackground,
    android: Color.android.dynamic.surfaceContainerLow,
    default: "#FFFFFF",
  })!,
  tertiarySystemBackground: Platform.select({
    ios: Color.ios.tertiarySystemBackground,
    android: Color.android.dynamic.surfaceContainer,
    default: "#E5E7EB",
  })!,
  onTint: "#FFFFFF",
};

const brandPalette = {
  light: {
    accent: "#15803D",
    accentSoft: "#DCFCE7",
    accentText: "#166534",
    protein: "#2563EB",
    carbs: "#D97706",
    fat: "#9333EA",
    water: "#0284C7",
    danger: "#DC2626",
    dangerSoft: "#FEE2E2",
    track: "#E5E7EB",
  },
  dark: {
    accent: "#4ADE80",
    accentSoft: "#14532D",
    accentText: "#BBF7D0",
    protein: "#60A5FA",
    carbs: "#FBBF24",
    fat: "#C084FC",
    water: "#38BDF8",
    danger: "#F87171",
    dangerSoft: "#7F1D1D",
    track: "#374151",
  },
} as const;

export function useBrandColors() {
  const scheme = useColorScheme();
  return brandPalette[scheme === "dark" ? "dark" : "light"];
}
