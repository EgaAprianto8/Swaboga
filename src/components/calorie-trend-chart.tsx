import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import {
  classifyCalendarDay,
  ON_TARGET_MAX_RATIO,
  ON_TARGET_MIN_RATIO,
} from "@/utils/calendar";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { formatNumber } from "@/utils/number";
import type { ChartBucketPoint } from "@/utils/trends";

const CHART_HEIGHT = 190;

/** Calorie bars against the on-target range. */
export function CalorieTrendChart({
  buckets,
  selectedKey,
  onSelect,
}: {
  buckets: readonly ChartBucketPoint[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
}) {
  const { palette } = useAppTheme();
  const targets = buckets
    .map((bucket) => bucket.targetCalories)
    .filter((target) => target !== null);
  const highestTarget = Math.max(0, ...targets);
  const isSameTarget = targets.every((target) => target === highestTarget);
  const max = Math.max(
    1,
    highestTarget * 1.25,
    ...buckets.map((bucket) => bucket.avgCalories)
  );
  const toHeight = (calories: number) => (calories / max) * CHART_HEIGHT;
  const compact = buckets.length > 8;
  const gap = compact ? 4 : 8;
  const colors = {
    empty: palette.track,
    logged: palette.logged,
    on_target: palette.onTarget,
    over: palette.overTarget,
    unknown: palette.inputBorder,
  };

  return (
    <View>
      {targets.length > 0 ? (
        <ThemedText style={styles.caption}>
          {isSameTarget
            ? `Pita hijau: ${formatNumber(Math.round(highestTarget * ON_TARGET_MIN_RATIO))} sampai ${formatNumber(Math.round(highestTarget * ON_TARGET_MAX_RATIO))} kkal`
            : "Pita hijau: target yang berlaku saat itu"}
        </ThemedText>
      ) : null}
      <View style={styles.chart}>
        <View style={[styles.columns, { gap }]}>
          {buckets.map((bucket, index) => {
            const target = bucket.targetCalories;
            const isFirst = index === 0;
            const isLast = index === buckets.length - 1;
            const selected = bucket.key === selectedKey;
            const status = classifyCalendarDay(
              bucket.avgCalories,
              target
            );
            return (
              <Pressable
                key={bucket.key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${bucket.label}, ${formatNumber(bucket.avgCalories)} kkal`}
                onPress={() => {
                  triggerSelectionHaptic();
                  onSelect(bucket.key);
                }}
                style={styles.column}
              >
                {/* Reaches just over halfway into the gaps, so the bands join up. */}
                {target !== null ? (
                  <View
                    style={[
                      styles.band,
                      {
                        left: isFirst ? 0 : -gap / 2,
                        right: isLast ? 0 : -gap / 2 - 1,
                        bottom: toHeight(target * ON_TARGET_MIN_RATIO),
                        height: toHeight(
                          target * (ON_TARGET_MAX_RATIO - ON_TARGET_MIN_RATIO)
                        ),
                        backgroundColor: palette.band,
                      },
                      isFirst && styles.bandStart,
                      isLast && styles.bandEnd,
                    ]}
                  />
                ) : null}
                <View
                  style={[
                    styles.bar,
                    {
                      height: Math.max(4, toHeight(bucket.avgCalories)),
                      backgroundColor: colors[status],
                      opacity: selected || !selectedKey ? 1 : 0.6,
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={[styles.labels, { gap }]}>
        {/* Twelve dates do not fit side by side, so every other one shows. */}
        {buckets
          .filter((_, index) => !compact || index % 2 === 0)
          .map((bucket) => (
            <ThemedText
              key={bucket.key}
              numberOfLines={1}
              style={[
                compact ? styles.labelCompact : styles.label,
                bucket.key === selectedKey && {
                  color: palette.text,
                  fontWeight: "800",
                },
              ]}
            >
              {bucket.label}
            </ThemedText>
          ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  caption: {
    marginBottom: 6,
    fontSize: 12,
    lineHeight: 16,
    textAlign: "right",
  },
  chart: {
    height: CHART_HEIGHT,
  },
  band: {
    position: "absolute",
  },
  bandStart: {
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
  },
  bandEnd: {
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
  },
  columns: {
    flex: 1,
    flexDirection: "row",
  },
  column: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  bar: {
    width: "100%",
    maxWidth: 32,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  labels: {
    marginTop: 8,
    flexDirection: "row",
  },
  label: {
    flex: 1,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 18,
  },
  labelCompact: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
  },
});
