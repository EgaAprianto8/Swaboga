import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTheme } from "@/hooks/use-theme-mode";
import { spacing } from "@/theme";

interface StickyFooterProps {
  children: React.ReactNode;
  insideTabs?: boolean;
}

export function StickyFooter({
  children,
  insideTabs = false,
}: StickyFooterProps) {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const bottomPadding = insideTabs
    ? spacing.sm + 4
    : Math.max(insets.bottom, spacing.md);

  return (
    <View
      style={[
        styles.footer,
        {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          paddingBottom: bottomPadding,
        },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm + 4,
    gap: spacing.sm,
  },
});
