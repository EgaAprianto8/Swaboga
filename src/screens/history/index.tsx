import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { colors, radius, spacing, useBrandColors } from "@/theme";
import { formatDisplayDate, formatShortWeekday } from "@/utils/date";

const CHART_HEIGHT = 140;

export function HistoryScreen() {
  const router = useRouter();
  const brand = useBrandColors();
  const { profile, recentTrends, weightLogs } = useSwaboga();

  if (!profile) {
    return (
      <View style={styles.emptyWrap}>
        <ThemedText variant="headline">Profil Belum Diatur</ThemedText>
        <ThemedText variant="subhead" style={styles.centeredText}>
          Atur profil dan target kalori terlebih dahulu untuk memantau tren
          mingguan Anda.
        </ThemedText>
        <Button
          title="Atur Profil Sekarang"
          onPress={() => router.push("/onboarding")}
        />
      </View>
    );
  }

  const maxBarCalories = Math.max(
    profile.dailyCalories * 1.15,
    ...recentTrends.map((item) => item.totalCalories),
    500
  );

  const loggedDays = recentTrends.filter((d) => d.totalCalories > 0);
  const avgCalories =
    loggedDays.length > 0
      ? Math.round(
          loggedDays.reduce((sum, d) => sum + d.totalCalories, 0) /
            loggedDays.length
        )
      : 0;
  const avgProtein =
    loggedDays.length > 0
      ? Math.round(
          (loggedDays.reduce((sum, d) => sum + d.totalProteinG, 0) /
            loggedDays.length) *
            10
        ) / 10
      : 0;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {/* Weekly averages */}
      <View style={styles.summaryRow}>
        <View style={[styles.statCard, styles.flexOne]}>
          <ThemedText variant="caption">Rata-rata Kalori</ThemedText>
          <ThemedText variant="title">{avgCalories} kkal</ThemedText>
          <ThemedText variant="caption">
            Target {profile.dailyCalories} kkal
          </ThemedText>
        </View>
        <View style={[styles.statCard, styles.flexOne]}>
          <ThemedText variant="caption">Rata-rata Protein</ThemedText>
          <ThemedText variant="title">{avgProtein} g</ThemedText>
          <ThemedText variant="caption">
            Target {profile.targetProteinG} g
          </ThemedText>
        </View>
      </View>

      {/* 7-day bar chart */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <ThemedText variant="headline">Asupan 7 Hari Terakhir</ThemedText>
          <ThemedText variant="caption">
            Garis batas: {profile.dailyCalories} kkal
          </ThemedText>
        </View>

        <View style={styles.chartArea}>
          {/* Target reference line */}
          <View
            style={[
              styles.targetLine,
              {
                bottom:
                  Math.round(
                    (profile.dailyCalories / maxBarCalories) * CHART_HEIGHT
                  ) + 22,
                borderColor: brand.accent,
              },
            ]}
          />

          {recentTrends.map((day) => {
            const barHeight =
              day.totalCalories > 0
                ? Math.max(
                    6,
                    Math.round((day.totalCalories / maxBarCalories) * CHART_HEIGHT)
                  )
                : 4;
            const isOver = day.totalCalories > profile.dailyCalories;
            const barColor =
              day.totalCalories === 0
                ? brand.track
                : isOver
                  ? brand.danger
                  : brand.accent;

            return (
              <View key={day.dateKey} style={styles.barColumn}>
                <ThemedText variant="caption" style={styles.barValueText}>
                  {day.totalCalories > 0 ? day.totalCalories : "-"}
                </ThemedText>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { height: barHeight, backgroundColor: barColor },
                    ]}
                  />
                </View>
                <ThemedText variant="caption">
                  {formatShortWeekday(day.dateKey)}
                </ThemedText>
              </View>
            );
          })}
        </View>
      </View>

      {/* Weight history */}
      <View style={styles.card}>
        <ThemedText variant="headline">Catatan Berat Badan Terakhir</ThemedText>
        {weightLogs.length === 0 ? (
          <ThemedText variant="subhead">
            Belum ada catatan berat badan tambahan.
          </ThemedText>
        ) : (
          <View style={styles.weightList}>
            {weightLogs.map((entry, idx) => (
              <View
                key={entry.id}
                style={[
                  styles.weightRow,
                  idx < weightLogs.length - 1 && styles.rowDivider,
                ]}
              >
                <ThemedText variant="body">
                  {formatDisplayDate(entry.dateKey)}
                </ThemedText>
                <ThemedText variant="headline">{entry.weightKg} kg</ThemedText>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.systemBackground,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  emptyWrap: {
    flex: 1,
    backgroundColor: colors.systemBackground,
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
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.xs,
  },
  card: {
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.md,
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
  weightList: {
    gap: 0,
  },
  weightRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm + 2,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
});
