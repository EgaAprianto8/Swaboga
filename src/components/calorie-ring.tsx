import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";

interface CalorieRingProps {
  consumed: number;
  target: number;
  size?: number;
  strokeWidth?: number;
}

export function CalorieRing({
  consumed,
  target,
  size = 166,
  strokeWidth = 12,
}: CalorieRingProps) {
  const { palette } = useAppTheme();
  const safeTarget = target > 0 ? target : 1;
  const remaining = target - consumed;
  const isOver = remaining < 0;
  const ratio = Math.min(1, Math.max(0, consumed / safeTarget));
  const percent = Math.round((consumed / safeTarget) * 100);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);
  const center = size / 2;

  const strokeColor = isOver ? palette.danger : palette.streak;

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={palette.track}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>

      <View style={styles.centerLabel}>
        <PlatformIcon
          sf="flame.fill"
          material="local-fire-department"
          size={16}
          color={strokeColor}
        />
        <ThemedText variant="caption">
          {isOver ? "Kelebihan" : "Sisa Hari Ini"}
        </ThemedText>
        <ThemedText
          variant="largeTitle"
          style={[styles.tabularNum, { color: strokeColor }]}
        >
          {Math.abs(remaining)}
        </ThemedText>
        <ThemedText variant="caption" style={styles.tabularNum}>
          kkal · {percent}%
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  centerLabel: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
});
