import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { CalorieRing } from "@/components/calorie-ring";
import { IconButton, TextLink } from "@/components/controls";
import { DayGoal } from "@/components/day-goal";
import { FoodArt } from "@/components/food-art";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { ON_HEAD, radius } from "@/theme";
import type { FoodLog, MealType } from "@/types/nutrition";
import { classifyCalendarDay } from "@/utils/calendar";
import type { GoalRecord } from "@/utils/goal-history";
import { formatNumber } from "@/utils/number";
import { MEAL_OPTIONS } from "@/utils/nutrition";

const SHORT_MEALS: Record<MealType, string> = {
  breakfast: "Sarapan",
  lunch: "Siang",
  snack: "Camilan",
  dinner: "Malam",
};

const MAX_DRAWINGS = 4;
const DRAWING = 32;

/** One day in Riwayat: the ring and the goal of that day, then its meals. */
export function DaySummary({
  title,
  logs,
  waterMl,
  isToday,
  goal,
  onLog,
  onOpenJournal,
}: {
  title: string;
  logs: readonly FoodLog[];
  waterMl: number;
  isToday: boolean;
  /** The goal that applied on this day, null when it was not recorded. */
  goal: GoalRecord | null;
  onLog: () => void;
  onOpenJournal: () => void;
}) {
  const { palette } = useAppTheme();
  const targetCalories = goal?.dailyCalories ?? null;
  const sum = (key: "calories" | "proteinG" | "carbsG" | "fatG") =>
    logs.reduce((total, log) => total + log[key], 0);
  const calories = Math.round(sum("calories"));
  const proteinG = sum("proteinG");
  const carbsG = sum("carbsG");
  const fatG = sum("fatG");
  const hasLogs = logs.length > 0;

  const status = {
    empty: null,
    unknown: null,
    // Today can still reach its target, so being below it is not a result yet.
    logged: isToday
      ? null
      : { label: "Di bawah target", fill: palette.logged, text: "#10261B" },
    on_target: {
      label: "Sesuai target",
      fill: palette.onTarget,
      text: ON_HEAD.text,
    },
    over: {
      label: "Melebihi target",
      fill: palette.overTarget,
      text: ON_HEAD.text,
    },
  }[classifyCalendarDay(calories, targetCalories)];

  const macros = [
    { label: "Protein", grams: proteinG, color: ON_HEAD.protein },
    { label: "Karbo", grams: carbsG, color: ON_HEAD.carbs },
    { label: "Lemak", grams: fatG, color: ON_HEAD.fat },
  ];
  const meals = MEAL_OPTIONS.map(({ value }) => {
    const items = logs.filter((log) => log.mealType === value);
    return {
      value,
      items,
      calories: items.reduce((total, log) => total + log.calories, 0),
    };
  }).filter((meal) => meal.items.length > 0);

  return (
    <View style={[styles.card, { backgroundColor: palette.surface }]}>
      <View style={[styles.head, { backgroundColor: palette.head }]}>
        <View style={styles.overview}>
          {hasLogs ? (
            <CalorieRing
              consumed={calories}
              target={targetCalories}
              proteinG={proteinG}
              carbsG={carbsG}
              fatG={fatG}
              size={116}
              stroke={14}
              center="consumed"
            />
          ) : null}
          <View style={styles.details}>
            <ThemedText variant="section" style={{ color: ON_HEAD.text }}>
              {title}
            </ThemedText>
            {status ? (
              <View style={[styles.status, { backgroundColor: status.fill }]}>
                <ThemedText
                  variant="caption"
                  style={{ color: status.text, fontWeight: "700" }}
                >
                  {status.label}
                </ThemedText>
              </View>
            ) : null}
            {hasLogs ? (
              <View style={styles.macros}>
                {macros.map((macro) => (
                  <View key={macro.label} style={styles.macro}>
                    <View
                      style={[styles.swatch, { backgroundColor: macro.color }]}
                    />
                    <ThemedText variant="caption" style={styles.macroName}>
                      {macro.label}
                    </ThemedText>
                    <ThemedText variant="caption" style={styles.macroGrams}>
                      {formatNumber(Math.round(macro.grams))} g
                    </ThemedText>
                  </View>
                ))}
              </View>
            ) : (
              <ThemedText variant="subhead" style={{ color: ON_HEAD.muted }}>
                Belum dicatat
              </ThemedText>
            )}
          </View>
        </View>
        {goal ? <DayGoal record={goal} /> : null}
      </View>

      <View style={styles.body}>
        {meals.map((meal) => (
          <View key={meal.value} style={styles.meal}>
            <ThemedText
              variant="subhead"
              style={[styles.mealName, { color: palette.text }]}
            >
              {SHORT_MEALS[meal.value]}
            </ThemedText>
            <View style={styles.drawings}>
              {meal.items.slice(0, MAX_DRAWINGS).map((log) => (
                <FoodArt key={log.id} foodName={log.foodName} size={DRAWING} />
              ))}
              {meal.items.length > MAX_DRAWINGS ? (
                <ThemedText variant="caption">
                  +{meal.items.length - MAX_DRAWINGS}
                </ThemedText>
              ) : null}
            </View>
            <ThemedText variant="headline">
              {formatNumber(Math.round(meal.calories))}
            </ThemedText>
          </View>
        ))}
        <View style={styles.footer}>
          <View
            accessible
            accessibilityLabel={`Air ${formatNumber(waterMl)} ml`}
            style={styles.water}
          >
            <Svg width={15} height={19} viewBox="0 0 17 21">
              <Path
                d="M1.5 1.5h14l-1.8 17a1.5 1.5 0 0 1-1.5 1.3H4.8a1.5 1.5 0 0 1-1.5-1.3z"
                fill={waterMl > 0 ? palette.waterFill : "none"}
                stroke={palette.water}
                strokeWidth={1.5}
              />
            </Svg>
            <ThemedText
              variant="subhead"
              style={{ color: palette.text, fontWeight: "600" }}
            >
              {formatNumber(waterMl)} ml
            </ThemedText>
          </View>
          {hasLogs ? (
            <TextLink title="Lihat jurnal" onPress={onOpenJournal} />
          ) : null}
          <IconButton
            icon="plus"
            label="Catat makanan"
            iconSize={20}
            color={palette.onTint}
            background={palette.accent}
            onPress={onLog}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  head: {
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 10,
  },
  overview: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },
  details: {
    flex: 1,
    minWidth: 0,
  },
  status: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: radius.full,
  },
  macros: {
    marginTop: 8,
    gap: 2,
  },
  macro: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  swatch: {
    width: 11,
    height: 11,
    borderRadius: 4,
  },
  macroName: {
    flex: 1,
    color: ON_HEAD.text,
  },
  macroGrams: {
    color: ON_HEAD.text,
    fontWeight: "700",
  },
  body: {
    paddingTop: 10,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  meal: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  mealName: {
    width: 66,
    fontWeight: "600",
  },
  drawings: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  footer: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  water: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
