import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import {
  CompactMacroIcons,
  FoodIconBadge,
} from "@/components/food-visuals";
import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import type { QuickFoodCandidate } from "@/types/nutrition";
import { triggerSelectionHaptic } from "@/utils/haptics";

interface MyFoodsStripProps {
  title?: string;
  subtitle?: string;
  onSelectCandidate: (candidate: QuickFoodCandidate) => void;
}

export function MyFoodsStrip({
  title = "Makanan Saya",
  subtitle = "Ketuk 1x untuk langsung catat",
  onSelectCandidate,
}: MyFoodsStripProps) {
  const { palette } = useAppTheme();
  const { recentFoods, frequentFoods } = useSwaboga();
  const [tab, setTab] = useState<"recent" | "frequent">("recent");

  if (recentFoods.length === 0 && frequentFoods.length === 0) {
    return null;
  }

  const list = tab === "recent" ? recentFoods : frequentFoods;

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <View style={styles.flexOne}>
          <ThemedText variant="headline">{title}</ThemedText>
          <ThemedText variant="caption">{subtitle}</ThemedText>
        </View>

        <View
          style={[
            styles.toggleWrap,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          {(
            [
              { key: "recent", label: "Terbaru" },
              { key: "frequent", label: "Sering" },
            ] as const
          ).map((opt) => {
            const active = tab === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => {
                  triggerSelectionHaptic();
                  setTab(opt.key);
                }}
                style={[
                  styles.togglePill,
                  active && { backgroundColor: palette.accentSoft },
                ]}
              >
                <ThemedText
                  variant="caption"
                  style={{
                    color: active ? palette.accentText : palette.textMuted,
                    fontWeight: active ? "700" : "500",
                  }}
                >
                  {opt.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {list.map((item) => (
          <Pressable
            key={`${item.foodName}-${item.portionLabel}`}
            accessibilityLabel={`Catat ulang ${item.foodName}`}
            onPress={() => {
              triggerSelectionHaptic();
              onSelectCandidate(item);
            }}
            style={({ pressed }) => [
              styles.itemCard,
              {
                backgroundColor: pressed
                  ? palette.surfaceElevated
                  : palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <View style={styles.cardTopRow}>
              <FoodIconBadge foodName={item.foodName} size={30} />
              <View style={styles.flexOne}>
                <ThemedText
                  variant="subhead"
                  style={{ fontWeight: "700" }}
                  numberOfLines={1}
                >
                  {item.foodName}
                </ThemedText>
                <ThemedText variant="caption" numberOfLines={1}>
                  {item.portionLabel}
                </ThemedText>
              </View>
              {item.useCount > 1 ? (
                <View
                  style={[
                    styles.countBadge,
                    { backgroundColor: palette.streakSoft },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    style={[
                      styles.tabularNum,
                      { fontSize: 10, color: palette.streak, fontWeight: "700" },
                    ]}
                  >
                    {item.useCount}x
                  </ThemedText>
                </View>
              ) : null}
            </View>

            <CompactMacroIcons
              proteinG={item.proteinG}
              carbsG={item.carbsG}
              fatG={item.fatG}
            />

            <View style={styles.cardBottomRow}>
              <ThemedText
                variant="caption"
                style={[
                  styles.tabularNum,
                  { color: palette.accentText, fontWeight: "700" },
                ]}
              >
                {Math.round(item.calories)} kkal
              </ThemedText>
              <View
                style={[
                  styles.plusCircle,
                  { backgroundColor: palette.accentSoft },
                ]}
              >
                <PlatformIcon
                  sf="plus"
                  material="add"
                  size={14}
                  color={palette.accentText}
                />
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.xs + 2,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  toggleWrap: {
    flexDirection: "row",
    borderRadius: radius.full,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  togglePill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  scrollContent: {
    gap: spacing.sm,
    paddingRight: spacing.xs,
  },
  itemCard: {
    width: 196,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.sm + 2,
    gap: spacing.xs + 2,
    justifyContent: "space-between",
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  countBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  cardBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  plusCircle: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
});
