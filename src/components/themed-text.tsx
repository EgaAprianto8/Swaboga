import { Text, TextProps } from "react-native";

import { useAppTheme } from "@/hooks/use-theme-mode";
import { type } from "@/theme";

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

  return (
    <Text
      style={[type[variant], { color: defaultColor }, style]}
      {...props}
    />
  );
}
