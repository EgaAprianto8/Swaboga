import { Pressable, StyleSheet, View } from "react-native";

import { IconButton, TextLink } from "@/components/controls";
import { ThemedText } from "@/components/themed-text";
import { useTodayKey } from "@/hooks/use-current-time";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius } from "@/theme";
import type { DailyTrendPoint } from "@/types/nutrition";
import {
  classifyCalendarDay,
  formatMonthYear,
  getMonthGrid,
  getYearMonthPrefix,
  WEEKDAYS_MON_FIRST,
} from "@/utils/calendar";
import { formatDisplayDate } from "@/utils/date";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { formatNumber } from "@/utils/number";

interface MonthCalendarProps {
  year: number;
  monthIndex0: number;
  selectedDateKey: string;
  monthlyPoints: readonly DailyTrendPoint[];
  /** Null when the target of that day is not known. */
  getTargetCalories: (dateKey: string) => number | null;
  onShiftMonth: (delta: number) => void;
  onJumpToday: () => void;
  onSelectDate: (dateKey: string) => void;
}

export function MonthCalendar({
  year,
  monthIndex0,
  selectedDateKey,
  monthlyPoints,
  getTargetCalories,
  onShiftMonth,
  onJumpToday,
  onSelectDate,
}: MonthCalendarProps) {
  const { palette } = useAppTheme();
  const todayKey = useTodayKey();
  const cells = getMonthGrid(year, monthIndex0);
  const caloriesByDate = new Map(
    monthlyPoints.map((point) => [point.dateKey, point.totalCalories])
  );
  const logged = monthlyPoints.filter((point) => point.totalCalories > 0);
  const statuses = logged.map((point) =>
    classifyCalendarDay(point.totalCalories, getTargetCalories(point.dateKey))
  );
  const onTargetCount = statuses.filter((item) => item === "on_target").length;
  const isCurrentMonth = todayKey.startsWith(
    getYearMonthPrefix(year, monthIndex0)
  );
  const fills = {
    empty: "transparent",
    logged: palette.logged,
    on_target: palette.onTarget,
    over: palette.overTarget,
    unknown: "transparent",
  };

  return (
    <View style={[styles.card, { backgroundColor: palette.surface }]}>
      <View style={styles.header}>
        <ThemedText variant="section" style={styles.month}>
          {formatMonthYear(year, monthIndex0)}
        </ThemedText>
        {isCurrentMonth && selectedDateKey === todayKey ? null : (
          <TextLink title="Hari ini" onPress={onJumpToday} />
        )}
        <IconButton
          icon="back"
          label="Bulan sebelumnya"
          iconSize={20}
          onPress={() => onShiftMonth(-1)}
        />
        <IconButton
          icon="right"
          label="Bulan berikutnya"
          iconSize={20}
          disabled={isCurrentMonth}
          onPress={() => onShiftMonth(1)}
        />
      </View>
      <ThemedText variant="caption">
        {logged.length > 0
          ? `${logged.length} hari tercatat, ${onTargetCount} sesuai target`
          : "Belum ada catatan di bulan ini"}
      </ThemedText>

      <View style={styles.grid}>
        {WEEKDAYS_MON_FIRST.map((name) => (
          <ThemedText key={name} style={styles.weekday}>
            {name}
          </ThemedText>
        ))}
        {cells.map(({ dateKey, dayNumber }, index) => {
          if (!dateKey) {
            return <View key={`empty-${index}`} style={styles.cell} />;
          }
          const calories = caloriesByDate.get(dateKey) ?? 0;
          const status = classifyCalendarDay(
            calories,
            getTargetCalories(dateKey)
          );
          const selected = dateKey === selectedDateKey;
          const future = dateKey > todayKey;
          return (
            <Pressable
              key={dateKey}
              accessibilityRole="button"
              accessibilityLabel={`${formatDisplayDate(dateKey, todayKey)}, ${calories > 0 ? `${formatNumber(Math.round(calories))} kkal` : "belum dicatat"}`}
              accessibilityState={{ selected, disabled: future }}
              disabled={future}
              onPress={() => {
                triggerSelectionHaptic();
                onSelectDate(dateKey);
              }}
              style={styles.cell}
            >
              <View
                style={[
                  styles.outline,
                  { borderColor: selected ? palette.text : "transparent" },
                ]}
              >
                {/* Android draws a square when a flattened view gets its colour later. */}
                <View
                  collapsable={false}
                  style={[
                    styles.day,
                    { backgroundColor: fills[status] },
                    status === "unknown" && {
                      borderWidth: 2,
                      borderColor: palette.logged,
                    },
                  ]}
                >
                  <ThemedText
                    variant="subhead"
                    style={{
                      fontWeight: "700",
                      color:
                        status === "on_target" || status === "over"
                          ? "#FFFFFF"
                          : status === "logged"
                            ? "#10261B"
                            : future
                              ? palette.textSubtle
                              : palette.text,
                    }}
                  >
                    {dayNumber}
                  </ThemedText>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.legend}>
        {[
          { label: "Sesuai target", color: palette.onTarget },
          { label: "Di bawah target", color: palette.logged },
          { label: "Melebihi", color: palette.overTarget },
          ...(statuses.includes("unknown")
            ? [{ label: "Tujuan belum diisi", color: null }]
            : []),
        ].map((item) => (
          <View key={item.label} style={styles.legendItem}>
            <View
              style={[
                styles.dot,
                item.color
                  ? { backgroundColor: item.color }
                  : { borderWidth: 2, borderColor: palette.logged },
              ]}
            />
            <ThemedText style={[styles.small, { color: palette.text }]}>
              {item.label}
            </ThemedText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingTop: 12,
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderRadius: radius.lg,
    borderCurve: "continuous",
  },
  header: {
    minHeight: 44,
    marginRight: -8,
    flexDirection: "row",
    alignItems: "center",
  },
  month: {
    flex: 1,
  },
  grid: {
    marginTop: 8,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  weekday: {
    width: `${100 / 7}%`,
    paddingVertical: 4,
    fontSize: 12,
    lineHeight: 16,
    textAlign: "center",
  },
  cell: {
    width: `${100 / 7}%`,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  outline: {
    padding: 2,
    borderWidth: 2,
    borderRadius: radius.full,
  },
  day: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  legend: {
    marginTop: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 16,
    rowGap: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 11,
    height: 11,
    borderRadius: radius.full,
  },
  small: {
    fontSize: 12,
    lineHeight: 16,
  },
});
