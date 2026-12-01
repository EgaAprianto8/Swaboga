import { TextStyle } from "react-native";

export const type = {
  largeTitle: { fontSize: 32, fontWeight: "700", letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: "700", letterSpacing: -0.3 },
  headline: { fontSize: 16, fontWeight: "600", letterSpacing: -0.1 },
  body: { fontSize: 15, fontWeight: "400" },
  subhead: { fontSize: 13, fontWeight: "400" },
  caption: { fontSize: 12, fontWeight: "400" },
} as const satisfies Record<string, TextStyle>;
