import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";

import { SectionTitle, TextLink } from "@/components/controls";
import { ThemedText } from "@/components/themed-text";
import { useTodayKey } from "@/hooks/use-current-time";
import { useAppTheme } from "@/hooks/use-theme-mode";
import type { WeightLog } from "@/types/nutrition";
import { formatDisplayDate } from "@/utils/date";
import { formatNumber, formatWeight } from "@/utils/number";

/** Weight entries, newest first, with a line towards the target. */
export function WeightHistory({
  logs,
  targetWeightKg,
}: {
  logs: readonly WeightLog[];
  targetWeightKg: number;
}) {
  const router = useRouter();
  const { palette } = useAppTheme();
  const todayKey = useTodayKey();
  const latest = logs[0];
  const oldest = logs[logs.length - 1];

  return (
    <View>
      <SectionTitle
        title="Berat badan"
        right={
          <TextLink
            title="Catat berat"
            onPress={() => router.push("/profile")}
          />
        }
      />
      {latest && oldest ? (
        <>
          <View style={styles.summary}>
            <View>
              <ThemedText variant="title">
                {formatWeight(latest.weightKg)} kg
              </ThemedText>
              {logs.length > 1 ? (
                <ThemedText variant="caption" style={styles.change}>
                  {describeChange(latest.weightKg - oldest.weightKg)} sejak{" "}
                  {formatDisplayDate(oldest.dateKey, todayKey)}
                </ThemedText>
              ) : null}
            </View>
            {logs.length > 1 ? (
              <Sparkline
                values={logs.slice(0, 10).map((log) => log.weightKg).reverse()}
                target={targetWeightKg}
              />
            ) : null}
          </View>
          {logs.map((log, index) => {
            const older = logs[index + 1];
            return (
              <View
                key={log.id}
                style={[styles.row, { borderTopColor: palette.separator }]}
              >
                <ThemedText
                  variant="subhead"
                  style={[styles.date, { color: palette.text }]}
                >
                  {formatDisplayDate(log.dateKey, todayKey)}
                </ThemedText>
                <ThemedText variant="caption" style={styles.delta}>
                  {older
                    ? describeChange(log.weightKg - older.weightKg).toLowerCase()
                    : ""}
                </ThemedText>
                <ThemedText
                  variant="subhead"
                  style={{ color: palette.text, fontWeight: "700" }}
                >
                  {formatWeight(log.weightKg)} kg
                </ThemedText>
              </View>
            );
          })}
        </>
      ) : (
        <ThemedText variant="subhead">Belum ada catatan berat.</ThemedText>
      )}
    </View>
  );
}

function describeChange(deltaKg: number): string {
  const rounded = Math.round(deltaKg * 10) / 10;
  if (rounded === 0) return "Tetap";
  return `${rounded < 0 ? "Turun" : "Naik"} ${formatNumber(Math.abs(rounded), 1)} kg`;
}

const HEIGHT = 60;
const PAD = 6;

function Sparkline({
  values,
  target,
}: {
  values: readonly number[];
  target: number;
}) {
  const { palette } = useAppTheme();
  const [width, setWidth] = useState(0);
  const all = [...values, target];
  const min = Math.min(...all);
  const span = Math.max(0.5, Math.max(...all) - min);
  const x = (index: number) =>
    PAD + (index / (values.length - 1)) * (width - PAD * 2);
  const y = (value: number) =>
    HEIGHT - PAD - ((value - min) / span) * (HEIGHT - PAD * 2);
  const last = values.length - 1;

  return (
    <View
      accessible
      accessibilityLabel={`Berat dari ${formatWeight(values[0])} ke ${formatWeight(values[last])} kg, target ${formatWeight(target)} kg`}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={styles.sparkline}
    >
      {width > PAD * 2 ? (
        <Svg width={width} height={HEIGHT}>
          <Line
            x1={0}
            x2={width}
            y1={y(target)}
            y2={y(target)}
            stroke={palette.textMuted}
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
          <Polyline
            points={values.map((value, i) => `${x(i)},${y(value)}`).join(" ")}
            fill="none"
            stroke={palette.accentText}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Circle
            cx={x(last)}
            cy={y(values[last])}
            r={4.5}
            fill={palette.accentText}
          />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },
  change: {
    maxWidth: 170,
  },
  row: {
    minHeight: 42,
    borderTopWidth: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  date: {
    flex: 1,
  },
  delta: {
    width: 100,
  },
  sparkline: {
    flex: 1,
    height: HEIGHT,
  },
});
