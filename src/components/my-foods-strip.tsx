import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { SectionTitle, TextTabs } from "@/components/controls";
import { FoodArt } from "@/components/food-art";
import { Icon } from "@/components/icon";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { ON_HEAD, radius } from "@/theme";
import type { QuickFoodCandidate } from "@/types/nutrition";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { formatNumber } from "@/utils/number";

export function getFoodKey(food: QuickFoodCandidate): string {
  return `${food.foodName}::${food.portionLabel}`;
}

/** Foods from the user's own history as tiles, three to a row. */
export function MyFoodsStrip({
  title,
  selectedKeys,
  onSelectCandidate,
}: {
  title: string;
  selectedKeys?: ReadonlySet<string>;
  onSelectCandidate: (candidate: QuickFoodCandidate) => void;
}) {
  const { palette } = useAppTheme();
  const { recentFoods, frequentFoods } = useSwaboga();
  const [tab, setTab] = useState<"frequent" | "recent">("frequent");

  if (recentFoods.length === 0) return null;
  const foods = tab === "recent" ? recentFoods : frequentFoods;

  return (
    <View style={styles.section}>
      <SectionTitle
        title={title}
        right={
          <TextTabs
            options={[
              { value: "frequent", label: "Sering" },
              { value: "recent", label: "Terbaru" },
            ]}
            value={tab}
            onChange={setTab}
          />
        }
      />
      <View style={styles.grid}>
        {foods.map((food) => {
          const key = getFoodKey(food);
          const active = selectedKeys?.has(key) ?? false;
          const color = active ? palette.onTint : palette.text;
          return (
            <View key={key} style={styles.cell}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${food.foodName}, ${food.portionLabel}, ${Math.round(food.calories)} kkal`}
                onPress={() => {
                  triggerSelectionHaptic();
                  onSelectCandidate(food);
                }}
                style={({ pressed }) => [
                  styles.tile,
                  {
                    backgroundColor: active ? palette.accent : palette.surface,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <FoodArt foodName={food.foodName} size={66} />
                <ThemedText
                  variant="caption"
                  numberOfLines={2}
                  style={{ color, fontWeight: "700", textAlign: "center" }}
                >
                  {food.foodName}
                </ThemedText>
                <View>
                  <ThemedText
                    numberOfLines={1}
                    style={[styles.small, { color }]}
                  >
                    {food.portionLabel}
                  </ThemedText>
                  <ThemedText style={[styles.small, { color }]}>
                    {formatNumber(Math.round(food.calories))} kkal
                  </ThemedText>
                </View>
                {active ? (
                  <View style={styles.check}>
                    <Icon
                      name="check"
                      size={16}
                      strokeWidth={3}
                      color={ON_HEAD.onHighlight}
                    />
                  </View>
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 4,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    margin: -5,
  },
  cell: {
    width: "33.33%",
    padding: 5,
  },
  tile: {
    flex: 1,
    minHeight: 156,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  small: {
    fontSize: 12,
    lineHeight: 16,
    textAlign: "center",
  },
  check: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: radius.full,
    backgroundColor: ON_HEAD.highlight,
    alignItems: "center",
    justifyContent: "center",
  },
});
