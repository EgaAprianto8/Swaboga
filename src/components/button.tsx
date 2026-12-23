import {
  ActivityIndicator,
  Pressable,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { ON_HEAD, radius } from "@/theme";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "highlight";

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: "sm" | "lg";
  loading?: boolean;
  disabled?: boolean;
  /** Shown at the right edge, for a figure that belongs to the action. */
  trailing?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "lg",
  loading = false,
  disabled = false,
  trailing,
  style,
}: ButtonProps) {
  const { palette } = useAppTheme();
  const colors = {
    primary: { bg: palette.accent, text: palette.onTint },
    secondary: { bg: palette.surfaceElevated, text: palette.text },
    ghost: { bg: "transparent", text: palette.accentText },
    danger: { bg: "transparent", text: palette.danger },
    highlight: { bg: ON_HEAD.highlight, text: ON_HEAD.onHighlight },
  }[variant];
  const isDisabled = disabled || loading;
  const label = (
    <ThemedText
      variant={size === "sm" ? "subhead" : "headline"}
      style={{ color: colors.text, fontWeight: "700", textAlign: "center" }}
    >
      {title}
    </ThemedText>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={trailing ? `${title}, ${trailing}` : title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        size === "sm" ? styles.sm : styles.lg,
        trailing !== undefined && styles.spread,
        {
          backgroundColor: colors.bg,
          opacity: isDisabled ? 0.45 : pressed ? 0.78 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={colors.text} /> : label}
      {trailing !== undefined && !loading ? (
        <ThemedText variant="headline" style={{ color: colors.text }}>
          {trailing}
        </ThemedText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.full,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  lg: {
    minHeight: 52,
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  sm: {
    minHeight: 44,
    paddingVertical: 6,
    paddingHorizontal: 18,
  },
  spread: {
    justifyContent: "space-between",
    paddingHorizontal: 24,
  },
});
