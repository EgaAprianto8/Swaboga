import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { TextLink } from "@/components/controls";
import { FoodArt } from "@/components/food-art";
import { Panel } from "@/components/form-controls";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import type { FoodLog } from "@/types/nutrition";
import { formatNumber } from "@/utils/number";
import { MEAL_OPTIONS } from "@/utils/nutrition";

const MAX_DRAWINGS = 4;

/** One day in Riwayat: calories by meal, macros, and water. */
export function DaySummary({
  title,
  logs,
  waterMl,
  goal,
  onLog,
  onOpenJournal,
}: {
  title: string;
  logs: readonly FoodLog[];
  waterMl: number;
  /** The goal that applied on this day. */
  goal: ReactNode;
  onLog: () => void;
  onOpenJournal: () => void;
}) {
  const { palette } = useAppTheme();
  const sum = (key: "calories" | "proteinG" | "carbsG" | "fatG") =>
    formatNumber(Math.round(logs.reduce((total, log) => total + log[key], 0)));

  return (
    <Panel>
      <View style={styles.header}>
        <ThemedText variant="headline">{title}</ThemedText>
        <ThemedText variant="section">
          {logs.length > 0 ? `${sum("calories")} kkal` : "Belum dicatat"}
        </ThemedText>
      </View>
      {goal}
      {logs.length > 0 ? (
        <>
          <ThemedText variant="caption" style={{ color: palette.text }}>
            Protein {sum("proteinG")} g, karbo {sum("carbsG")} g, lemak{" "}
            {sum("fatG")} g
          </ThemedText>
          <View style={styles.meals}>
            {MEAL_OPTIONS.map((meal) => {
              const items = logs.filter((log) => log.mealType === meal.value);
              const total = items.reduce((t, log) => t + log.calories, 0);
              return (
                <View key={meal.value} style={styles.meal}>
                  <ThemedText
                    variant="subhead"
                    style={[styles.mealName, { color: palette.text }]}
                  >
                    {meal.label}
                  </ThemedText>
                  <View style={styles.drawings}>
                    {items.slice(0, MAX_DRAWINGS).map((log) => (
                      <FoodArt key={log.id} foodName={log.foodName} size={30} />
                    ))}
                    {items.length > MAX_DRAWINGS ? (
                      <ThemedText
                        variant="caption"
                        style={{ color: palette.text }}
                      >
                        +{items.length - MAX_DRAWINGS}
                      </ThemedText>
                    ) : null}
                  </View>
                  <ThemedText
                    variant="subhead"
                    style={{ color: palette.text, fontWeight: "700" }}
                  >
                    {items.length > 0 ? formatNumber(Math.round(total)) : "–"}
                  </ThemedText>
                </View>
              );
            })}
          </View>
        </>
      ) : null}
      <View style={styles.footer}>
        <ThemedText
          variant="subhead"
          style={[styles.water, { color: palette.text }]}
        >
          Air {formatNumber(waterMl)} ml
        </ThemedText>
        <TextLink title="Catat" onPress={onLog} />
        <TextLink title="Lihat jurnal" onPress={onOpenJournal} />
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  meals: {
    marginTop: 8,
  },
  meal: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  mealName: {
    width: 96,
  },
  drawings: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  footer: {
    marginBottom: -8,
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },
  water: {
    flex: 1,
  },
});
