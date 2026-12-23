import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTheme } from "@/hooks/use-theme-mode";

export function StickyFooter({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        styles.footer,
        {
          backgroundColor: palette.bg,
          paddingBottom: Math.max(insets.bottom, 12) + 8,
        },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 8,
  },
});
