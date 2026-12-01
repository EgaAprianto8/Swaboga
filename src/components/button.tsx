import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SIZE_STYLES: Record<ButtonSize, ViewStyle> = {
  sm: { paddingVertical: spacing.xs + 2, paddingHorizontal: spacing.sm + 4 },
  md: { paddingVertical: spacing.sm + 4, paddingHorizontal: spacing.md },
  lg: { paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
};

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  style,
}: ButtonProps) {
  const { palette } = useAppTheme();

  const colorsByVariant = {
    primary: { bg: palette.accent, text: palette.onTint, border: "transparent" },
    secondary: {
      bg: palette.surfaceElevated,
      text: palette.text,
      border: palette.border,
    },
    ghost: { bg: "transparent", text: palette.accentText, border: "transparent" },
    danger: {
      bg: palette.dangerSoft,
      text: palette.danger,
      border: "transparent",
    },
  }[variant];

  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        SIZE_STYLES[size],
        {
          backgroundColor: colorsByVariant.bg,
          borderColor: colorsByVariant.border,
          borderWidth: variant === "secondary" ? 1 : 0,
          opacity: isDisabled ? 0.45 : pressed ? 0.78 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colorsByVariant.text} />
      ) : (
        <ThemedText
          variant={size === "sm" ? "subhead" : "headline"}
          style={{ color: colorsByVariant.text, fontWeight: "700" }}
        >
          {title}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
});
