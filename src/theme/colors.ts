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
    default: "#F9FAFB",
  })!,
  secondarySystemBackground: Platform.select({
    ios: Color.ios.secondarySystemBackground,
    android: Color.android.dynamic.surfaceContainerLow,
    default: "#FFFFFF",
  })!,
  onTint: "#FFFFFF",
};

const brandPalette = {
  light: {
    accent: "#15803D",
    accentSoft: "#DCFCE7",
    accentText: "#166534",
  },
  dark: {
    accent: "#4ADE80",
    accentSoft: "#14532D",
    accentText: "#BBF7D0",
  },
} as const;

export function useBrandColors() {
  const scheme = useColorScheme();
  return brandPalette[scheme === "dark" ? "dark" : "light"];
}
