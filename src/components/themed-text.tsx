import {
  StyleSheet,
  Text,
  type TextProps,
  type TextStyle,
} from "react-native";

import { useAppTheme } from "@/hooks/use-theme-mode";
import { fontFamilyForWeight, type } from "@/theme";

export function ThemedText({
  variant = "body",
  style,
  ...props
}: TextProps & { variant?: keyof typeof type }) {
  const { palette } = useAppTheme();
  const defaultColor =
    variant === "subhead" || variant === "caption"
      ? palette.textMuted
      : palette.text;
  const { fontWeight, ...flat } = {
    ...type[variant],
    color: defaultColor,
    ...StyleSheet.flatten(style),
  } as TextStyle;
  const lineHeight = Number(flat.lineHeight);

  return (
    <Text
      style={[
        styles.base,
        flat,
        // A size set by the caller must not keep the variant's line height.
        Number(flat.fontSize) > lineHeight * 0.9 && { lineHeight: undefined },
        { fontFamily: fontFamilyForWeight(fontWeight) },
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    fontVariant: ["tabular-nums"],
  },
});
