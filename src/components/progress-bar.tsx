import { StyleSheet, View } from "react-native";

import { radius, useBrandColors } from "@/theme";

interface ProgressBarProps {
  value: number;
  max: number;
  color?: string;
  height?: number;
}

export function ProgressBar({
  value,
  max,
  color,
  height = 8,
}: ProgressBarProps) {
  const brand = useBrandColors();
  const safeMax = max > 0 ? max : 1;
  const ratio = Math.min(1, Math.max(0, value / safeMax));
  const fillColor = color ?? brand.accent;

  return (
    <View
      style={[
        styles.track,
        {
          height,
          backgroundColor: brand.track,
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
