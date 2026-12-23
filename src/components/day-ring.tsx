import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { ThemedText } from "@/components/themed-text";
import { ON_HEAD, radius } from "@/theme";

const SIZE = 38;
const RADIUS = 16;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** One day of the week strip, with a ring for calories against the target. */
export function DayRing({
  weekday,
  dayNumber,
  ratio,
  selected,
}: {
  weekday: string;
  dayNumber: number;
  ratio: number;
  selected: boolean;
}) {
  const filled = Math.min(1, Math.max(0, ratio)) * CIRCUMFERENCE;
  return (
    <View style={styles.wrap}>
      <ThemedText
        style={{
          fontSize: 12,
          lineHeight: 16,
          fontWeight: selected ? "700" : "500",
          color: selected ? ON_HEAD.text : ON_HEAD.muted,
        }}
      >
        {weekday}
      </ThemedText>
      <View style={[styles.circle, selected && styles.selected]}>
        <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke={selected ? ON_HEAD.onHighlight : ON_HEAD.text}
            strokeOpacity={0.2}
            strokeWidth={3.5}
          />
          {filled > 0 ? (
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke={selected ? "#3E9B4F" : ON_HEAD.highlight}
              strokeWidth={3.5}
              strokeDasharray={`${filled} ${CIRCUMFERENCE}`}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          ) : null}
        </Svg>
        <ThemedText
          variant="subhead"
          style={{
            fontWeight: "700",
            color: selected ? ON_HEAD.onHighlight : ON_HEAD.text,
          }}
        >
          {dayNumber}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    minHeight: 64,
    alignItems: "center",
    justifyContent: "space-between",
  },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  selected: {
    backgroundColor: ON_HEAD.text,
  },
});
