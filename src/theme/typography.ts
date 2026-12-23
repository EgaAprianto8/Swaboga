import type { TextStyle } from "react-native";

export const type = {
  largeTitle: { fontSize: 30, lineHeight: 37, fontWeight: "800", letterSpacing: -1 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: "800", letterSpacing: -0.6 },
  section: { fontSize: 18, lineHeight: 24, fontWeight: "800", letterSpacing: -0.3 },
  headline: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
  body: { fontSize: 15, lineHeight: 21, fontWeight: "500" },
  subhead: { fontSize: 14, lineHeight: 20, fontWeight: "500" },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: "500" },
} as const satisfies Record<string, TextStyle>;

/** Android picks a custom font by family name only, so each weight is a family. */
export function fontFamilyForWeight(weight: TextStyle["fontWeight"]): string {
  const value =
    weight === "bold" ? 700 : weight === "normal" ? 400 : Number(weight ?? 500);
  if (value >= 800) return "PlusJakartaSans_800ExtraBold";
  if (value >= 700) return "PlusJakartaSans_700Bold";
  if (value >= 600) return "PlusJakartaSans_600SemiBold";
  return "PlusJakartaSans_500Medium";
}
