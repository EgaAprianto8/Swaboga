import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton, MacroLegend } from "@/components/controls";
import { MealJournal } from "@/components/meal-journal";
import { MyFoodsStrip } from "@/components/my-foods-strip";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useTodayKey } from "@/hooks/use-current-time";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { ON_HEAD, radius } from "@/theme";
import type { QuickFoodCandidate } from "@/types/nutrition";
import { formatDisplayDate, shiftDateKey } from "@/utils/date";
import { triggerSuccessHaptic } from "@/utils/haptics";
import { inferDefaultMealType } from "@/utils/my-foods";
import { formatNumber } from "@/utils/number";
import { MEAL_OPTIONS } from "@/utils/nutrition";

export function FoodJournalScreen() {
  const insets = useSafeAreaInsets();
  const todayKey = useTodayKey();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const {
    getGoalOn,
    selectedDate,
    setSelectedDate,
    summary,
    relogFood,
    deleteFoodLog,
  } = useSwaboga();

  const goal = getGoalOn(selectedDate);

  const handleRelog = async (candidate: QuickFoodCandidate) => {
    const meal = inferDefaultMealType();
    const mealLabel = MEAL_OPTIONS.find((m) => m.value === meal)?.label;
    try {
      const created = await relogFood(candidate, meal);
      triggerSuccessHaptic();
      showToast(`${candidate.foodName} masuk ${mealLabel}.`, "success", {
        actionLabel: "Urungkan",
        onAction: () => void deleteFoodLog(created.id),
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal mencatat ulang makanan.",
        "error"
      );
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <SubScreenHeader title="Jurnal makan" />
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingBottom: insets.bottom + 24 },
        ]}
      >
        <View style={[styles.summary, { backgroundColor: palette.head }]}>
          <View style={styles.dateRow}>
            <IconButton
              icon="back"
              label="Hari sebelumnya"
              color={ON_HEAD.text}
              onPress={() => setSelectedDate(shiftDateKey(selectedDate, -1))}
            />
            <ThemedText
              variant="headline"
              style={{ color: ON_HEAD.text }}
              onPress={() => setSelectedDate(todayKey)}
            >
              {formatDisplayDate(selectedDate, todayKey)}
            </ThemedText>
            <IconButton
              icon="right"
              label="Hari berikutnya"
              color={ON_HEAD.text}
              onPress={() => setSelectedDate(shiftDateKey(selectedDate, 1))}
            />
          </View>
          <View style={styles.totalRow}>
            <ThemedText style={styles.total}>
              {formatNumber(summary.totalCalories)}
            </ThemedText>
            {goal ? (
              <ThemedText style={{ color: ON_HEAD.text }}>
                dari {formatNumber(goal.dailyCalories)} kkal
              </ThemedText>
            ) : null}
          </View>
          <View style={styles.legend}>
            <MacroLegend
              proteinG={summary.totalProteinG}
              carbsG={summary.totalCarbsG}
              fatG={summary.totalFatG}
            />
          </View>
        </View>

        <MealJournal detailed />
        <MyFoodsStrip
          title="Catat ulang"
          onSelectCandidate={(c) => void handleRelog(c)}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 20,
    gap: 12,
  },
  summary: {
    padding: 8,
    paddingBottom: 16,
    borderRadius: radius.lg,
    borderCurve: "continuous",
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  totalRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 6,
    marginBottom: 12,
  },
  total: {
    color: ON_HEAD.text,
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "800",
    letterSpacing: -1,
  },
  legend: {
    paddingHorizontal: 10,
  },
});
