import { StyleSheet, View } from "react-native";

import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius } from "@/theme";

interface ProgressBarProps {
  value: number;
  max: number;
  color?: string;
  trackColor?: string;
  height?: number;
}

export function ProgressBar({
  value,
  max,
  color,
  trackColor,
  height = 8,
}: ProgressBarProps) {
  const { palette } = useAppTheme();
  const safeMax = max > 0 ? max : 1;
  const ratio = Math.min(1, Math.max(0, value / safeMax));
  const fillColor = color ?? palette.accent;

  return (
    <View
      style={[
        styles.track,
        {
          height,
          backgroundColor: trackColor ?? palette.track,
        },
      ]}
    >
      <View
        style={[
          styles.fill,
          {
            width: `${Math.round(ratio * 100)}%`,
            backgroundColor: fillColor,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: "100%",
    borderRadius: radius.full,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.full,
  },
});
