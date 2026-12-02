import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { CompactMacroIcons } from "@/components/food-visuals";
import { HevyCalendar } from "@/components/hevy-calendar";
import { PlatformIcon } from "@/components/platform-icon";
import { ScreenHeader } from "@/components/screen-header";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import type { DailyTrendPoint, FoodLog } from "@/types/nutrition";
import { getYearMonthPrefix, shiftMonth } from "@/utils/calendar";
import {
  formatDisplayDate,
  getTodayDateKey,
  parseDateKey,
} from "@/utils/date";
import { triggerSelectionHaptic } from "@/utils/haptics";
import {
  buildMultiRangeTrendSummary,
  getTrendRangeStartKey,
  type TrendPeriod,
} from "@/utils/trends";

const CHART_HEIGHT = 128;

const PERIOD_OPTIONS: readonly { value: TrendPeriod; label: string }[] = [
  { value: "7d", label: "7 Hari" },
  { value: "3m", label: "3 Bulan" },
  { value: "1y", label: "1 Tahun" },
] as const;

export function HistoryScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const {
    profile,
    recentTrends,
    weightLogs,
    weeklyStreak,
    loggedDates,
    setSelectedDate,
    getTrendsInRange,
    getMonthlySummaries,
    getFoodLogsByDate,
  } = useSwaboga();

  const todayKey = getTodayDateKey();
  const todayDate = parseDateKey(todayKey);

  const [calYear, setCalYear] = useState(todayDate.getFullYear());
  const [calMonth0, setCalMonth0] = useState(todayDate.getMonth());
  const [calendarDateKey, setCalendarDateKey] = useState(todayKey);
  const [monthlyPoints, setMonthlyPoints] = useState<DailyTrendPoint[]>([]);
  const [inspectedLogs, setInspectedLogs] = useState<FoodLog[]>([]);

  const [trendPeriod, setTrendPeriod] = useState<TrendPeriod>("7d");
  const [rangePoints, setRangePoints] = useState<DailyTrendPoint[]>([]);
  const [selectedBucketKey, setSelectedBucketKey] = useState<string | null>(
    null
  );

  const loadRangeTrends = useCallback(
    async (period: TrendPeriod) => {
      if (period === "7d") return;
      const startKey = getTrendRangeStartKey(period, todayKey);
      const rows = await getTrendsInRange(startKey, todayKey);
      setRangePoints(rows);
    },
    [getTrendsInRange, todayKey]
  );

  useEffect(() => {
    void loadRangeTrends(trendPeriod);
  }, [loadRangeTrends, loggedDates, trendPeriod]);

  const loadMonth = useCallback(
    async (y: number, m0: number) => {
      const prefix = getYearMonthPrefix(y, m0);
      const data = await getMonthlySummaries(prefix);
      setMonthlyPoints(data);
    },
    [getMonthlySummaries]
  );

  const loadDayDetails = useCallback(
    async (dateKey: string) => {
      const logs = await getFoodLogsByDate(dateKey);
      setInspectedLogs(logs);
    },
    [getFoodLogsByDate]
  );

  useEffect(() => {
    void loadMonth(calYear, calMonth0);
  }, [calMonth0, calYear, loadMonth, loggedDates]);

  useEffect(() => {
    void loadDayDetails(calendarDateKey);
  }, [calendarDateKey, loadDayDetails, loggedDates]);

  const activeSourcePoints = trendPeriod === "7d" ? recentTrends : rangePoints;
  const activeSummary = useMemo(
    () =>
      buildMultiRangeTrendSummary(
        activeSourcePoints,
        profile?.dailyCalories ?? 2000,
        trendPeriod,
        todayKey
      ),
    [activeSourcePoints, profile?.dailyCalories, todayKey, trendPeriod]
  );

  if (!profile) {
    return (
      <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
        <ScreenHeader title="Kalender" subtitle="Konsistensi & Tren" />
        <View style={styles.emptyWrap}>
          <ThemedText variant="headline">Profil Belum Diatur</ThemedText>
          <ThemedText variant="subhead" style={styles.centeredText}>
            Atur profil dan target kalori terlebih dahulu untuk memantau
            kalender konsistensi dan tren mingguan Anda.
          </ThemedText>
          <Button
            title="Atur Profil Sekarang"
            onPress={() => router.push("/onboarding")}
          />
        </View>
      </View>
    );
  }

  const handleShiftMonth = (delta: number) => {
    const next = shiftMonth(calYear, calMonth0, delta);
    setCalYear(next.year);
    setCalMonth0(next.monthIndex0);
  };

  const handleJumpToday = () => {
    const now = parseDateKey(todayKey);
    setCalYear(now.getFullYear());
    setCalMonth0(now.getMonth());
    setCalendarDateKey(todayKey);
  };

  const inspectedSummary = monthlyPoints.find(
    (p) => p.dateKey === calendarDateKey
  );
  const inspectedCalories = inspectedLogs.reduce(
    (sum, item) => sum + item.calories,
    0
  );
  const inspectedProtein =
    Math.round(
      inspectedLogs.reduce((sum, item) => sum + item.proteinG, 0) * 10
    ) / 10;
  const inspectedCarbs =
    Math.round(
      inspectedLogs.reduce((sum, item) => sum + item.carbsG, 0) * 10
    ) / 10;
  const inspectedFat =
    Math.round(inspectedLogs.reduce((sum, item) => sum + item.fatG, 0) * 10) /
    10;

  const maxBarCalories = Math.max(
    profile.dailyCalories * 1.15,
    ...activeSummary.buckets.map((item) => item.avgCalories),
    500
  );

  const {
    buckets,
    loggedDaysCount,
    onTargetDaysCount,
    avgCalories,
    avgProteinG: avgProtein,
    bestBucket,
  } = activeSummary;

  const activePeriodLabel =
    trendPeriod === "7d"
      ? "7 Hari"
      : trendPeriod === "3m"
        ? "3 Bulan"
        : "1 Tahun";

  const inspectedBucket =
    buckets.find((b) => b.key === selectedBucketKey) ?? bestBucket;

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      <ScreenHeader
        title="Mingguan"
        subtitle={`${loggedDates.length} hari tercatat keseluruhan`}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
      >
        {/* Hevy-Inspired Monthly Calendar */}
        <HevyCalendar
          year={calYear}
          monthIndex0={calMonth0}
          selectedDateKey={calendarDateKey}
          monthlyPoints={monthlyPoints}
          targetCalories={profile.dailyCalories}
          weeklyStreak={weeklyStreak}
          onShiftMonth={handleShiftMonth}
          onJumpToday={handleJumpToday}
          onSelectDate={(key) => setCalendarDateKey(key)}
        />

        {/* Selected Day Inspector */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.rowBetween}>
            <View style={styles.rowIcon}>
              <PlatformIcon
                sf="calendar"
                material="event-note"
                size={20}
                color={palette.accent}
              />
              <View>
                <ThemedText variant="caption">RINGKASAN TANGGAL</ThemedText>
                <ThemedText variant="headline">
                  {formatDisplayDate(calendarDateKey)}
                </ThemedText>
              </View>
            </View>
            <View style={styles.rowIconTight}>
              <PlatformIcon
                sf="flame.fill"
                material="local-fire-department"
                size={18}
                color={palette.streak}
              />
              <ThemedText
                variant="title"
                style={[styles.tabularNum, { color: palette.streak }]}
              >
                {Math.round(inspectedCalories)} kkal
              </ThemedText>
            </View>
          </View>

          <View style={styles.macroWaterRow}>
            <CompactMacroIcons
              proteinG={inspectedProtein}
              carbsG={inspectedCarbs}
              fatG={inspectedFat}
            />
            <View style={styles.rowIconTight}>
              <PlatformIcon
                sf="drop.fill"
                material="water-drop"
                size={13}
                color={palette.water}
              />
              <ThemedText
                variant="caption"
                style={[styles.tabularNum, { color: palette.water, fontWeight: "700" }]}
              >
                {inspectedSummary?.waterMl ?? 0} ml
              </ThemedText>
            </View>
          </View>

          {inspectedLogs.length === 0 ? (
            <ThemedText variant="subhead">
              Belum ada makanan yang dicatat pada tanggal ini.
            </ThemedText>
          ) : (
            <View style={styles.dayLogList}>
              {inspectedLogs.slice(0, 4).map((log, idx) => (
                <View
                  key={log.id}
                  style={[
                    styles.dayLogRow,
                    idx > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: palette.separator,
                    },
                  ]}
                >
                  <ThemedText
                    variant="subhead"
                    style={{ flex: 1 }}
                    numberOfLines={1}
                  >
                    {log.foodName}
                  </ThemedText>
                  <ThemedText
                    variant="subhead"
                    style={[styles.tabularNum, { fontWeight: "600" }]}
                  >
                    {Math.round(log.calories)} kkal
                  </ThemedText>
                </View>
              ))}
              {inspectedLogs.length > 4 ? (
                <ThemedText variant="caption">
                  +{inspectedLogs.length - 4} item lainnya
                </ThemedText>
              ) : null}
            </View>
          )}

          <View style={styles.inspectorActionRow}>
            <Button
              title="Lihat Jurnal"
              variant="secondary"
              size="sm"
              style={styles.inspectorActionBtn}
              onPress={() => {
                triggerSelectionHaptic();
                setSelectedDate(calendarDateKey);
                router.push("/food-journal");
              }}
            />
            <Button
              title="Catat Asupan"
              variant="primary"
              size="sm"
              style={styles.inspectorActionBtn}
              onPress={() => {
                triggerSelectionHaptic();
                setSelectedDate(calendarDateKey);
                router.push("/add-food");
              }}
            />
          </View>
        </View>

        {/* Period Averages with Icons */}
        <View style={styles.summaryRow}>
          <View
            style={[
              styles.statCard,
              styles.flexOne,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <View style={styles.rowIconTight}>
              <PlatformIcon
                sf="flame.fill"
                material="local-fire-department"
                size={15}
                color={palette.streak}
              />
              <ThemedText variant="caption">
                Rata-rata {activePeriodLabel}
              </ThemedText>
            </View>
            <ThemedText
              variant="title"
              style={[styles.tabularNum, { color: palette.streak }]}
            >
              {avgCalories} kkal
            </ThemedText>
            <ThemedText variant="caption" style={styles.tabularNum}>
              Target {profile.dailyCalories} kkal
            </ThemedText>
          </View>

          <View
            style={[
              styles.statCard,
              styles.flexOne,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <View style={styles.rowIconTight}>
              <PlatformIcon
                sf="dumbbell.fill"
                material="fitness-center"
                size={15}
                color={palette.protein}
              />
              <ThemedText variant="caption">Rata-rata Protein</ThemedText>
            </View>
            <ThemedText
              variant="title"
              style={[styles.tabularNum, { color: palette.protein }]}
            >
              {avgProtein} g
            </ThemedText>
            <ThemedText variant="caption" style={styles.tabularNum}>
              Target {profile.targetProteinG} g
            </ThemedText>
          </View>
        </View>

        {/* Multi-Range Calorie Bar Chart (7 Hari | 3 Bulan | 1 Tahun) */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <View style={styles.rowBetween}>
              <View style={styles.rowIconTight}>
                <PlatformIcon
                  sf="chart.bar.fill"
                  material="bar-chart"
                  size={19}
                  color={palette.streak}
                />
                <ThemedText variant="headline">Tren Kalori</ThemedText>
              </View>

              <View
                style={[
                  styles.periodSwitchBar,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.border,
                  },
                ]}
              >
                {PERIOD_OPTIONS.map((opt) => {
                  const active = trendPeriod === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      accessibilityRole="button"
                      accessibilityLabel={`Grafik ${opt.label}`}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setSelectedBucketKey(null);
                        setTrendPeriod(opt.value);
                      }}
                      style={({ pressed }) => [
                        styles.periodPill,
                        active && { backgroundColor: palette.streak },
                        pressed && styles.pressed,
                      ]}
                    >
                      <ThemedText
                        variant="caption"
                        style={{
                          fontSize: 11,
                          fontWeight: "700",
                          color: active ? "#FFFFFF" : palette.textMuted,
                        }}
                      >
                        {opt.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <ThemedText variant="caption" style={styles.tabularNum}>
              {loggedDaysCount > 0 && inspectedBucket
                ? `${onTargetDaysCount}/${loggedDaysCount} hari tepat target · ${inspectedBucket.label}: ${inspectedBucket.avgCalories} kkal/hari`
                : `Garis target: ${profile.dailyCalories} kkal`}
            </ThemedText>
          </View>

          <View style={styles.chartArea}>
            <View
              style={[
                styles.targetLine,
                {
                  bottom:
                    Math.round(
                      (profile.dailyCalories / maxBarCalories) * CHART_HEIGHT
                    ) + 22,
                  borderColor: palette.streak,
                },
              ]}
            />

            {buckets.map((bucket) => {
              const barHeight =
                bucket.avgCalories > 0
                  ? Math.max(
                      6,
                      Math.round(
                        (bucket.avgCalories / maxBarCalories) * CHART_HEIGHT
                      )
                    )
                  : 4;
              const isOver = bucket.avgCalories > profile.dailyCalories;
              const isSelected = inspectedBucket?.key === bucket.key;
              const barColor =
                bucket.avgCalories === 0
                  ? palette.track
                  : isOver
                    ? palette.danger
                    : palette.streak;

              return (
                <Pressable
                  key={bucket.key}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setSelectedBucketKey(bucket.key);
                  }}
                  style={styles.barColumn}
                >
                  <ThemedText
                    variant="caption"
                    style={[
                      styles.barValueText,
                      styles.tabularNum,
                      buckets.length > 8 && styles.compactBarValue,
                      isSelected && { color: palette.text, fontWeight: "700" },
                    ]}
                  >
                    {bucket.avgCalories > 0
                      ? buckets.length > 8 && bucket.avgCalories >= 1000
                        ? `${(bucket.avgCalories / 1000).toFixed(1)}k`
                        : bucket.avgCalories
                      : "-"}
                  </ThemedText>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        buckets.length > 8 && styles.slimBarFill,
                        {
                          height: barHeight,
                          backgroundColor: barColor,
                          opacity: isSelected || !selectedBucketKey ? 1 : 0.72,
                        },
                      ]}
                    />
                  </View>
                  <ThemedText
                    variant="caption"
                    style={[
                      buckets.length > 8 && styles.compactBarLabel,
                      isSelected && { color: palette.text, fontWeight: "700" },
                    ]}
                  >
                    {bucket.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Weight history with Scale icon */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.rowIcon}>
            <PlatformIcon
              sf="scalemass.fill"
              material="monitor-weight"
              size={19}
              color={palette.accent}
            />
            <ThemedText variant="headline">Riwayat Berat Badan</ThemedText>
          </View>
          {weightLogs.length === 0 ? (
            <ThemedText variant="subhead">
              Belum ada catatan berat badan tambahan.
            </ThemedText>
          ) : (
            <View>
              {weightLogs.map((entry, idx) => (
                <View
                  key={entry.id}
                  style={[
                    styles.weightRow,
                    idx < weightLogs.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: palette.separator,
                    },
                  ]}
                >
                  <ThemedText variant="body">
                    {formatDisplayDate(entry.dateKey)}
                  </ThemedText>
                  <ThemedText variant="headline" style={styles.tabularNum}>
                    {entry.weightKg} kg
                  </ThemedText>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.sm,
  },
  centeredText: {
    textAlign: "center",
  },
  summaryRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  flexOne: {
    flex: 1,
  },
  statCard: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.xs,
  },
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowIcon: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  rowIconTight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  macroWaterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  periodSwitchBar: {
    flexDirection: "row",
    borderRadius: radius.full,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  periodPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  compactBarValue: {
    fontSize: 9,
  },
  slimBarFill: {
    width: 13,
  },
  compactBarLabel: {
    fontSize: 10,
  },
  pressed: {
    opacity: 0.72,
  },
  dayLogList: {
    gap: 0,
  },
  dayLogRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.xs + 4,
    gap: spacing.sm,
  },
  cardHeader: {
    gap: 2,
  },
  chartArea: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: CHART_HEIGHT + 44,
    paddingTop: spacing.md,
    position: "relative",
  },
  targetLine: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: "dashed",
    opacity: 0.7,
  },
  barColumn: {
    flex: 1,
    alignItems: "center",
    gap: spacing.xs,
  },
  barValueText: {
    fontSize: 10,
  },
  barTrack: {
    height: CHART_HEIGHT,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  barFill: {
    width: 20,
    borderRadius: radius.sm,
  },
  weightRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm + 2,
  },
  inspectorActionRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  inspectorActionBtn: {
    flex: 1,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
});
