import { Pressable, StyleSheet, View } from "react-native";

import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useTodayKey } from "@/hooks/use-current-time";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import type { DailyTrendPoint } from "@/types/nutrition";
import {
  classifyCalendarDay,
  formatMonthYear,
  getMonthGrid,
  WEEKDAYS_MON_FIRST,
} from "@/utils/calendar";
import { triggerSelectionHaptic } from "@/utils/haptics";

interface HevyCalendarProps {
  year: number;
  monthIndex0: number;
  selectedDateKey: string;
  monthlyPoints: readonly DailyTrendPoint[];
  targetCalories: number;
  weeklyStreak: number;
  onShiftMonth: (delta: number) => void;
  onJumpToday: () => void;
  onSelectDate: (dateKey: string) => void;
}

export function HevyCalendar({
  year,
  monthIndex0,
  selectedDateKey,
  monthlyPoints,
  targetCalories,
  weeklyStreak,
  onShiftMonth,
  onJumpToday,
  onSelectDate,
}: HevyCalendarProps) {
  const { palette } = useAppTheme();
  const todayKey = useTodayKey();

  const cells = getMonthGrid(year, monthIndex0);
  const pointByDate = new Map(monthlyPoints.map((p) => [p.dateKey, p]));

  const activeDaysInMonth = monthlyPoints.filter(
    (p) => p.totalCalories > 0
  ).length;
  const onTargetDaysInMonth = monthlyPoints.filter(
    (p) =>
      classifyCalendarDay(p.totalCalories, targetCalories) === "on_target"
  ).length;

  const rows: (typeof cells)[] = [];
  for (let i = 0; i < cells.length; i += 7) {
    rows.push(cells.slice(i, i + 7));
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
        },
      ]}
    >
      {/* Top Stats Row (Hevy-style streak + active days) */}
      <View
        style={[
          styles.statsStrip,
          { backgroundColor: palette.surfaceElevated },
        ]}
      >
        <View style={styles.statCell}>
          <View style={styles.statValueRow}>
            <PlatformIcon
              sf="flame.fill"
              material="local-fire-department"
              size={16}
              color={palette.streak}
            />
            <ThemedText
              variant="headline"
              style={[styles.tabularNum, { color: palette.streak }]}
            >
              {weeklyStreak} minggu
            </ThemedText>
          </View>
          <ThemedText variant="caption">Konsistensi</ThemedText>
        </View>

        <View
          style={[
            styles.statDivider,
            { backgroundColor: palette.separator },
          ]}
        />

        <View style={styles.statCell}>
          <ThemedText variant="headline" style={styles.tabularNum}>
            {activeDaysInMonth} hari
          </ThemedText>
          <ThemedText variant="caption">Aktif Bulan Ini</ThemedText>
        </View>

        <View
          style={[
            styles.statDivider,
            { backgroundColor: palette.separator },
          ]}
        />

        <View style={styles.statCell}>
          <ThemedText
            variant="headline"
            style={[styles.tabularNum, { color: palette.accentText }]}
          >
            {onTargetDaysInMonth} hari
          </ThemedText>
          <ThemedText variant="caption">Sesuai Target</ThemedText>
        </View>
      </View>

      {/* Month Navigator */}
      <View style={styles.monthBar}>
        <Pressable
          accessibilityLabel="Bulan sebelumnya"
          onPress={() => {
            triggerSelectionHaptic();
            onShiftMonth(-1);
          }}
          style={({ pressed }) => [
            styles.monthArrow,
            { backgroundColor: palette.surfaceElevated },
            pressed && styles.pressed,
          ]}
        >
          <PlatformIcon sf="chevron.left" material="chevron-left" size={20} />
        </Pressable>

        <Pressable onPress={onJumpToday} style={styles.monthTitleWrap}>
          <ThemedText variant="headline">
            {formatMonthYear(year, monthIndex0)}
          </ThemedText>
        </Pressable>

        <Pressable
          accessibilityLabel="Bulan berikutnya"
          onPress={() => {
            triggerSelectionHaptic();
            onShiftMonth(1);
          }}
          style={({ pressed }) => [
            styles.monthArrow,
            { backgroundColor: palette.surfaceElevated },
            pressed && styles.pressed,
          ]}
        >
          <PlatformIcon
            sf="chevron.right"
            material="chevron-right"
            size={20}
          />
        </Pressable>
      </View>

      {/* Weekday Header */}
      <View style={styles.weekdayRow}>
        {WEEKDAYS_MON_FIRST.map((dayName) => (
          <View key={dayName} style={styles.weekdayCell}>
            <ThemedText variant="caption" style={{ fontWeight: "600" }}>
              {dayName}
            </ThemedText>
          </View>
        ))}
      </View>

      {/* Calendar Matrix */}
      <View style={styles.gridRows}>
        {rows.map((week, rowIdx) => (
          <View key={rowIdx} style={styles.weekRow}>
            {week.map((cell, colIdx) => {
              if (!cell.dateKey || !cell.dayNumber) {
                return <View key={`empty-${colIdx}`} style={styles.dayCell} />;
              }

              const point = pointByDate.get(cell.dateKey);
              const status = classifyCalendarDay(
                point?.totalCalories ?? 0,
                targetCalories
              );
              const isSelected = cell.dateKey === selectedDateKey;
              const isToday = cell.dateKey === todayKey;

              const fillColor =
                status === "on_target"
                  ? palette.accent
                  : status === "logged"
                    ? palette.protein
                    : status === "over"
                      ? palette.danger
                      : "transparent";

              const textColor =
                status === "on_target"
                  ? palette.onTint
                  : status === "logged" || status === "over"
                    ? "#FFFFFF"
                    : isToday
                      ? palette.accentText
                      : palette.text;

              return (
                <Pressable
                  key={cell.dateKey}
                  accessibilityLabel={`Tanggal ${cell.dateKey}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onSelectDate(cell.dateKey!);
                  }}
                  style={styles.dayCell}
                >
                  <View
                    style={[
                      styles.dayCircle,
                      {
                        backgroundColor: fillColor,
                        borderColor: isSelected
                          ? palette.text
                          : isToday && status === "empty"
                            ? palette.accent
                            : "transparent",
                        borderWidth: isSelected ? 2 : isToday ? 1.5 : 0,
                      },
                    ]}
                  >
                    <ThemedText
                      variant="subhead"
                      style={[
                        styles.tabularNum,
                        {
                          color: textColor,
                          fontWeight:
                            status !== "empty" || isToday ? "700" : "500",
                        },
                      ]}
                    >
                      {cell.dayNumber}
                    </ThemedText>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* Legend */}
      <View style={styles.legendRow}>
        <LegendItem color={palette.accent} label="Sesuai Target" />
        <LegendItem color={palette.protein} label="Tercatat" />
        <LegendItem color={palette.danger} label="Melebihi" />
      </View>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <ThemedText variant="caption">{label}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.md,
  },
  statsStrip: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
  },
  statCell: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  statValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
  },
  monthBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  monthArrow: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  monthTitleWrap: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  weekdayRow: {
    flexDirection: "row",
  },
  weekdayCell: {
    flex: 1,
    alignItems: "center",
  },
  gridRows: {
    gap: spacing.xs + 2,
  },
  weekRow: {
    flexDirection: "row",
  },
  dayCell: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2,
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  pressed: {
    opacity: 0.7,
  },
});
