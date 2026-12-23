import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { ThemedText } from "@/components/themed-text";
import { ON_HEAD } from "@/theme";
import { formatNumber } from "@/utils/number";

interface CalorieRingProps {
  consumed: number;
  target: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  size?: number;
}

const STROKE = 22;
const GAP = 3;

/**
 * Calories eaten against the target. The filled part is split by how many
 * calories came from protein, carbs, and fat, in the colours of the labels.
 */
export function CalorieRing({
  consumed,
  target,
  proteinG,
  carbsG,
  fatG,
  size = 184,
}: CalorieRingProps) {
  const remaining = target - consumed;
  const center = size / 2;
  const radius = (size - STROKE) / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  const filled =
    circumference * Math.min(1, Math.max(0, consumed / Math.max(1, target)));

  const energy = [
    { color: ON_HEAD.protein, kcal: proteinG * 4 },
    { color: ON_HEAD.carbs, kcal: carbsG * 4 },
    { color: ON_HEAD.fat, kcal: fatG * 9 },
  ];
  const energyTotal = energy.reduce((sum, part) => sum + part.kcal, 0);
  // Foods saved with calories only still fill the ring, in a neutral colour.
  const parts =
    energyTotal > 0 ? energy : [{ color: ON_HEAD.highlight, kcal: 1 }];
  const partsTotal = energyTotal > 0 ? energyTotal : 1;
  const arcs = parts.map((part, index) => {
    const before = parts
      .slice(0, index)
      .reduce((sum, previous) => sum + previous.kcal, 0);
    return {
      color: part.color,
      start: (before / partsTotal) * filled,
      length: (part.kcal / partsTotal) * filled,
    };
  });

  return (
    <View
      accessible
      accessibilityLabel={`Sudah ${formatNumber(consumed)} dari ${formatNumber(target)} kkal`}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={ON_HEAD.track}
          strokeWidth={STROKE}
          fill="none"
        />
        {arcs.map((arc) =>
          arc.length > 0 ? (
            <Circle
              key={arc.color}
              cx={center}
              cy={center}
              r={radius}
              stroke={arc.color}
              strokeWidth={STROKE}
              fill="none"
              strokeDasharray={`${Math.max(1, arc.length - GAP)} ${circumference}`}
              strokeDashoffset={-arc.start}
              transform={`rotate(-90 ${center} ${center})`}
            />
          ) : null
        )}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <ThemedText style={styles.value}>
          {formatNumber(Math.abs(remaining))}
        </ThemedText>
        <ThemedText variant="caption" style={{ color: ON_HEAD.muted }}>
          {remaining < 0 ? "kkal lebih" : "kkal lagi"}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  value: {
    color: ON_HEAD.text,
    fontSize: 35,
    lineHeight: 42,
    fontWeight: "800",
    letterSpacing: -1.2,
  },
});
