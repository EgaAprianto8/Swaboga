import React from "react";
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { GlassView, isGlassEffectAPIAvailable } from "expo-glass-effect";

import { radius } from "@/theme";

interface FrostedSurfaceProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  blurPx?: number;
}

/**
 * Adaptive blurred/frosted surface for camera floating overlays:
 * uses Liquid Glass on supported iOS, CSS backdrop-filter on Web, and crisp
 * translucent dark scrim on Android so overlaid text remains high-contrast.
 */
export function FrostedSurface({
  children,
  style,
  blurPx = 16,
}: FrostedSurfaceProps) {
  if (Platform.OS === "ios" && isGlassEffectAPIAvailable()) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme="dark"
        style={[styles.base, styles.iosGlassFallback, style]}
      >
        {children}
      </GlassView>
    );
  }

  const webBlur =
    Platform.OS === "web"
      ? ({
          backdropFilter: `blur(${blurPx}px)`,
          WebkitBackdropFilter: `blur(${blurPx}px)`,
        } as unknown as ViewStyle)
      : undefined;

  return (
    <View style={[styles.base, styles.frostedScrim, webBlur, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.20)",
    overflow: "hidden",
  },
  frostedScrim: {
    backgroundColor: "rgba(9, 14, 26, 0.72)",
  },
  iosGlassFallback: {
    backgroundColor: "rgba(9, 14, 26, 0.35)",
  },
});
