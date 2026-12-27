import { Redirect, useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { CalorieRing } from "@/components/calorie-ring";
import { IconButton, SectionTitle, TextLink } from "@/components/controls";
import { DayRing } from "@/components/day-ring";
import { HeadStatusBar } from "@/components/head-status-bar";
import { KaloopLogo } from "@/components/kaloop-logo";
import { MealJournal } from "@/components/meal-journal";
import { ReviewNotice } from "@/components/review-notice";
import { ThemedText } from "@/components/themed-text";
import { UpdateNotice } from "@/components/update-notice";
import { WaterCard } from "@/components/water-card";
import { useCurrentTime } from "@/hooks/use-current-time";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { ON_HEAD, radius } from "@/theme";
import {
  formatDisplayDate,
  formatShortWeekday,
  getRecentDateKeys,
  parseDateKey,
  toLocalDateKey,
} from "@/utils/date";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { formatNumber } from "@/utils/number";

export function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isDark, palette, toggleTheme } = useAppTheme();
  const {
    status,
    errorMessage,
    profile,
    getGoalOn,
    selectedDate,
    setSelectedDate,
    foodLogs,
    summary,
    recentTrends,
    pendingReminderCount,
    refresh,
  } = useSwaboga();
  const now = useCurrentTime();

  if (status !== "ready") {
    return (
      <View style={[styles.centerState, { backgroundColor: palette.bg }]}>
        {status === "loading" ? (
          <ActivityIndicator size="large" color={palette.accent} />
        ) : (
          <>
            <ThemedText variant="section">Data tidak bisa dibuka</ThemedText>
            <ThemedText variant="subhead" style={styles.centeredText}>
              {errorMessage ?? "Database di HP ini gagal dibaca."}
            </ThemedText>
            <Button title="Coba lagi" onPress={() => void refresh()} />
          </>
        )}
      </View>
    );
  }

  if (!profile) {
    return <Redirect href="/onboarding" />;
  }

  const todayKey = toLocalDateKey(now);
  const caloriesByDate = new Map(
    recentTrends.map((point) => [point.dateKey, point.totalCalories])
  );
  // Without a record for that day, the current targets are the closest there is.
  const dayTargets = getGoalOn(selectedDate) ?? profile;
  const macros = [
    {
      label: "Protein",
      value: summary.totalProteinG,
      target: dayTargets.targetProteinG,
      color: ON_HEAD.protein,
    },
    {
      label: "Karbo",
      value: summary.totalCarbsG,
      target: dayTargets.targetCarbsG,
      color: ON_HEAD.carbs,
    },
    {
      label: "Lemak",
      value: summary.totalFatG,
      target: dayTargets.targetFatG,
      color: ON_HEAD.fat,
    },
  ];

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <HeadStatusBar />
      <ScrollView>
        <View
          style={[
            styles.head,
            { backgroundColor: palette.head, paddingTop: insets.top + 10 },
          ]}
        >
          {/* Continues the header colour when the page is pulled down. */}
          <View
            style={[styles.overscroll, { backgroundColor: palette.head }]}
          />
          <View style={styles.titleRow}>
            <KaloopLogo size={28} color={ON_HEAD.highlight} />
            <ThemedText
              variant="section"
              accessibilityRole="header"
              style={styles.dateTitle}
              onPress={() => setSelectedDate(todayKey)}
            >
              {formatDisplayDate(selectedDate, todayKey)}
            </ThemedText>
            <IconButton
              icon={isDark ? "sun" : "moon"}
              label={isDark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
              color={ON_HEAD.text}
              onPress={toggleTheme}
            />
            <View>
              <IconButton
                icon="sliders"
                label={
                  pendingReminderCount > 0
                    ? `Pengaturan, ${pendingReminderCount} pengingat menunggu`
                    : "Pengaturan"
                }
                color={ON_HEAD.text}
                onPress={() => router.push("/settings")}
              />
              {pendingReminderCount > 0 ? (
                <View pointerEvents="none" style={styles.reminderDot} />
              ) : null}
            </View>
          </View>

          <View style={styles.week}>
            {getRecentDateKeys(todayKey, 7).map((dateKey) => (
              <Pressable
                key={dateKey}
                accessibilityRole="button"
                accessibilityState={{ selected: dateKey === selectedDate }}
                accessibilityLabel={`${formatDisplayDate(dateKey, todayKey)}, ${formatNumber(caloriesByDate.get(dateKey) ?? 0)} kkal`}
                onPress={() => {
                  triggerSelectionHaptic();
                  setSelectedDate(dateKey);
                }}
                style={styles.day}
              >
                <DayRing
                  weekday={formatShortWeekday(dateKey)}
                  dayNumber={parseDateKey(dateKey).getDate()}
                  ratio={
                    (caloriesByDate.get(dateKey) ?? 0) /
                    (getGoalOn(dateKey) ?? profile).dailyCalories
                  }
                  selected={dateKey === selectedDate}
                />
              </Pressable>
            ))}
          </View>

          <View style={styles.ringRow}>
            <CalorieRing
              consumed={summary.totalCalories}
              target={dayTargets.dailyCalories}
              proteinG={summary.totalProteinG}
              carbsG={summary.totalCarbsG}
              fatG={summary.totalFatG}
            />
            <View style={styles.macros}>
              {macros.map((macro) => (
                <View key={macro.label} style={styles.macro}>
                  <View style={styles.macroLabel}>
                    <View
                      style={[styles.swatch, { backgroundColor: macro.color }]}
                    />
                    <ThemedText variant="subhead" style={styles.macroName}>
                      {macro.label}
                    </ThemedText>
                  </View>
                  <ThemedText variant="caption" style={{ color: ON_HEAD.muted }}>
                    <ThemedText variant="headline" style={{ color: ON_HEAD.text }}>
                      {formatNumber(Math.round(macro.value))}
                    </ThemedText>{" "}
                    dari {macro.target} g
                  </ThemedText>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        {
                          backgroundColor: macro.color,
                          width: `${Math.min(100, (macro.value / Math.max(1, macro.target)) * 100)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={[styles.content, { backgroundColor: palette.bg }]}>
          <UpdateNotice />
          <ReviewNotice />
          <View>
            <SectionTitle
              title="Jurnal makan"
              right={
                <TextLink
                  title="Buka jurnal"
                  trailingIcon="right"
                  onPress={() => router.push("/food-journal")}
                />
              }
            />
            <ThemedText variant="caption">
              {foodLogs.length > 0
                ? `${foodLogs.length} makanan, ${formatNumber(summary.totalCalories)} dari ${formatNumber(dayTargets.dailyCalories)} kkal`
                : "Belum ada catatan di hari ini"}
            </ThemedText>
            <MealJournal />
          </View>
          <WaterCard targetMl={profile.dailyWaterMl} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  centeredText: {
    textAlign: "center",
  },
  overscroll: {
    position: "absolute",
    top: -400,
    left: 0,
    right: 0,
    height: 400,
  },
  head: {
    paddingHorizontal: 20,
    paddingBottom: 22,
    gap: 14,
  },
  titleRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    marginRight: -10,
  },
  dateTitle: {
    flex: 1,
    marginLeft: 10,
    color: ON_HEAD.text,
    fontSize: 19,
  },
  reminderDot: {
    position: "absolute",
    top: 9,
    right: 8,
    width: 9,
    height: 9,
    borderRadius: radius.full,
    backgroundColor: ON_HEAD.protein,
  },
  week: {
    flexDirection: "row",
    marginHorizontal: -6,
  },
  day: {
    flex: 1,
    alignItems: "center",
  },
  ringRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
  },
  macros: {
    flex: 1,
    gap: 13,
  },
  macro: {
    gap: 3,
  },
  macroLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  swatch: {
    width: 12,
    height: 12,
    borderRadius: 4,
  },
  macroName: {
    color: ON_HEAD.text,
    fontWeight: "700",
  },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: ON_HEAD.track,
    overflow: "hidden",
  },
  fill: {
    height: 5,
    borderRadius: 3,
  },
  content: {
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 28,
    gap: 16,
  },
});
