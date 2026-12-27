import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { CalorieTrendChart } from "@/components/calorie-trend-chart";
import { Segmented, type SegmentOption } from "@/components/controls";
import { DayGoal } from "@/components/day-goal";
import { DaySummary } from "@/components/day-summary";
import { MonthCalendar } from "@/components/month-calendar";
import { ThemedText } from "@/components/themed-text";
import { WeightHistory } from "@/components/weight-history";
import { useTodayKey } from "@/hooks/use-current-time";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import type { DailyTrendPoint, FoodLog } from "@/types/nutrition";
import { getYearMonthPrefix, shiftMonth } from "@/utils/calendar";
import { formatDisplayDate, parseDateKey } from "@/utils/date";
import { formatNumber } from "@/utils/number";
import {
  buildMultiRangeTrendSummary,
  getTrendRangeStartKey,
  type TrendPeriod,
} from "@/utils/trends";

const PERIOD_OPTIONS: readonly SegmentOption<TrendPeriod>[] = [
  { value: "7d", label: "7 hari" },
  { value: "3m", label: "3 bulan" },
  { value: "1y", label: "1 tahun" },
];

export function HistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const {
    profile,
    getGoalOn,
    recentTrends,
    weightLogs,
    weeklyStreak,
    loggedDates,
    setSelectedDate,
    getTrendsInRange,
    getMonthlySummaries,
    getFoodLogsByDate,
  } = useSwaboga();

  const todayKey = useTodayKey();
  const todayDate = parseDateKey(todayKey);

  const [calYear, setCalYear] = useState(todayDate.getFullYear());
  const [calMonth0, setCalMonth0] = useState(todayDate.getMonth());
  const [calendarDateKey, setCalendarDateKey] = useState(todayKey);
  const [monthlyPoints, setMonthlyPoints] = useState<DailyTrendPoint[]>([]);
  const [inspectedLogs, setInspectedLogs] = useState<FoodLog[]>([]);
  const [inspectedWaterMl, setInspectedWaterMl] = useState(0);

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

  useEffect(() => {
    void loadMonth(calYear, calMonth0);
  }, [calMonth0, calYear, loadMonth, loggedDates]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      getFoodLogsByDate(calendarDateKey),
      getTrendsInRange(calendarDateKey, calendarDateKey),
    ]).then(([logs, points]) => {
      if (!active) return;
      setInspectedLogs(logs);
      setInspectedWaterMl(points[0]?.waterMl ?? 0);
    });
    return () => {
      active = false;
    };
  }, [calendarDateKey, getFoodLogsByDate, getTrendsInRange, loggedDates]);

  const activeSourcePoints = trendPeriod === "7d" ? recentTrends : rangePoints;
  const activeSummary = useMemo(
    () =>
      buildMultiRangeTrendSummary(
        activeSourcePoints,
        getGoalOn,
        trendPeriod,
        todayKey
      ),
    [activeSourcePoints, getGoalOn, todayKey, trendPeriod]
  );

  if (!profile) {
    return (
      <View style={[styles.empty, { backgroundColor: palette.bg }]}>
        <ThemedText variant="section">Profil belum diisi</ThemedText>
        <ThemedText variant="subhead">
          Isi data tubuh untuk melihat riwayat dan tren kalori.
        </ThemedText>
        <Button title="Isi profil" onPress={() => router.push("/onboarding")} />
      </View>
    );
  }

  const selectDate = (dateKey: string) => {
    const date = parseDateKey(dateKey);
    setCalYear(date.getFullYear());
    setCalMonth0(date.getMonth());
    setCalendarDateKey(dateKey);
  };
  const openForSelectedDate = (path: "/add-food" | "/food-journal") => {
    setSelectedDate(calendarDateKey);
    router.push(path);
  };

  const { buckets, target, judgedDaysCount, onTargetDaysCount } = activeSummary;
  const isDaily = trendPeriod === "7d";
  const selectedKey = isDaily ? calendarDateKey : selectedBucketKey;
  const selectedBucket = isDaily
    ? undefined
    : buckets.find((bucket) => bucket.key === selectedBucketKey);
  const averages = [
    {
      label: "Rata-rata kalori",
      value: `${formatNumber(activeSummary.avgCalories)} kkal`,
      target: target?.dailyCalories,
    },
    {
      label: "Rata-rata protein",
      value: `${formatNumber(activeSummary.avgProteinG)} g`,
      target: target?.targetProteinG,
    },
  ];

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 14 },
        ]}
      >
        <View>
          <View style={styles.titleRow}>
            <ThemedText variant="title" accessibilityRole="header">
              Riwayat
            </ThemedText>
            {weeklyStreak > 0 ? (
              <ThemedText variant="subhead">
                {weeklyStreak} minggu beruntun
              </ThemedText>
            ) : null}
          </View>
          <ThemedText variant="largeTitle" style={styles.headline}>
            {judgedDaysCount > 0
              ? `${onTargetDaysCount} dari ${judgedDaysCount} hari sesuai target`
              : "Belum ada hari yang bisa dihitung"}
          </ThemedText>
          <Segmented
            options={PERIOD_OPTIONS}
            value={trendPeriod}
            onChange={(period) => {
              setSelectedBucketKey(null);
              setTrendPeriod(period);
            }}
          />
        </View>

        <CalorieTrendChart
          buckets={buckets}
          selectedKey={selectedKey}
          onSelect={isDaily ? selectDate : setSelectedBucketKey}
        />
        {selectedBucket ? (
          <ThemedText variant="subhead" style={{ color: palette.text }}>
            {trendPeriod === "3m"
              ? `Minggu mulai ${selectedBucket.label}`
              : selectedBucket.label}
            {selectedBucket.loggedDays > 0
              ? `: rata-rata ${formatNumber(selectedBucket.avgCalories)} kkal, ${selectedBucket.loggedDays} hari tercatat`
              : ": belum ada catatan"}
          </ThemedText>
        ) : null}

        <View style={styles.averages}>
          {averages.map((item) => (
            <View key={item.label}>
              <ThemedText variant="caption">{item.label}</ThemedText>
              <ThemedText variant="title">{item.value}</ThemedText>
              {item.target === undefined ? null : (
                <ThemedText variant="caption">
                  target {formatNumber(item.target)}
                </ThemedText>
              )}
            </View>
          ))}
        </View>

        <View style={styles.days}>
          <MonthCalendar
            year={calYear}
            monthIndex0={calMonth0}
            selectedDateKey={calendarDateKey}
            monthlyPoints={monthlyPoints}
            getTargetCalories={(dateKey) =>
              getGoalOn(dateKey)?.dailyCalories ?? null
            }
            onShiftMonth={(delta) => {
              const next = shiftMonth(calYear, calMonth0, delta);
              setCalYear(next.year);
              setCalMonth0(next.monthIndex0);
            }}
            onJumpToday={() => selectDate(todayKey)}
            onSelectDate={setCalendarDateKey}
          />
          <DaySummary
            title={formatDisplayDate(calendarDateKey, todayKey)}
            logs={inspectedLogs}
            waterMl={inspectedWaterMl}
            targetCalories={
              getGoalOn(calendarDateKey)?.dailyCalories ?? null
            }
            isToday={calendarDateKey === todayKey}
            goal={
              <DayGoal
                key={calendarDateKey}
                dateKey={calendarDateKey}
                todayKey={todayKey}
              />
            }
            onLog={() => openForSelectedDate("/add-food")}
            onOpenJournal={() => openForSelectedDate("/food-journal")}
          />
        </View>

        <WeightHistory
          logs={weightLogs}
          targetWeightKg={profile.targetWeightKg}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  empty: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
    gap: 14,
  },
  container: {
    paddingHorizontal: 20,
    paddingBottom: 28,
    gap: 20,
  },
  titleRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headline: {
    marginTop: 8,
    marginBottom: 14,
  },
  averages: {
    flexDirection: "row",
    gap: 28,
  },
  days: {
    gap: 12,
  },
});
