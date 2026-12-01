import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { ConfirmModal } from "@/components/confirm-modal";
import {
  CompactMacroIcons,
  FoodIconBadge,
} from "@/components/food-visuals";
import { MyFoodsStrip } from "@/components/my-foods-strip";
import { PlatformIcon } from "@/components/platform-icon";
import { ProgressBar } from "@/components/progress-bar";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { radius, spacing } from "@/theme";
import type {
  FoodLog,
  FoodSource,
  MealType,
  QuickFoodCandidate,
} from "@/types/nutrition";
import { formatDisplayDate } from "@/utils/date";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/utils/haptics";
import { getMealVisual } from "@/utils/meal-theme";
import { inferDefaultMealType } from "@/utils/my-foods";
import { MEAL_OPTIONS } from "@/utils/nutrition";

function getSourceBadge(source: FoodSource): string {
  switch (source) {
    case "scan":
      return "Foto AI";
    case "ai_text":
      return "Cepat";
    case "barcode":
      return "Barcode";
    case "tkpi":
      return "Lokal";
    case "preset":
      return "Cepat";
    default:
      return "Manual";
  }
}

export function FoodJournalScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const {
    profile,
    selectedDate,
    foodLogs,
    summary,
    addFoodLog,
    relogFood,
    deleteFoodLog,
  } = useSwaboga();
  const [pendingDeleteItem, setPendingDeleteItem] = useState<FoodLog | null>(
    null
  );

  const handleOneTapRelog = async (candidate: QuickFoodCandidate) => {
    const slot = inferDefaultMealType();
    const slotLabel =
      MEAL_OPTIONS.find((m) => m.value === slot)?.label ?? "Makan";
    try {
      const created = await relogFood(candidate, slot);
      triggerSuccessHaptic();
      showToast(`${candidate.foodName} dicatat ke ${slotLabel}.`, "success", {
        actionLabel: "Urungkan",
        onAction: () => {
          void deleteFoodLog(created.id);
        },
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal mencatat ulang makanan.",
        "error"
      );
    }
  };

  const performDelete = (item: FoodLog) => {
    void deleteFoodLog(item.id);
    showToast(`"${item.foodName}" dihapus.`, "info", {
      actionLabel: "Pulihkan",
      onAction: () => {
        void addFoodLog({
          dateKey: item.dateKey,
          mealType: item.mealType,
          foodName: item.foodName,
          portionLabel: item.portionLabel,
          calories: item.calories,
          proteinG: item.proteinG,
          carbsG: item.carbsG,
          fatG: item.fatG,
          source: item.source,
          notes: item.notes,
        });
      },
    });
  };

  const confirmDelete = (item: FoodLog) => {
    triggerSelectionHaptic();
    setPendingDeleteItem(item);
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteItem) return;
    const target = pendingDeleteItem;
    setPendingDeleteItem(null);
    triggerSelectionHaptic();
    performDelete(target);
  };

  const dailyTarget = profile?.dailyCalories ?? 2000;

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      <SubScreenHeader
        title="Jurnal Makan"
        subtitle={`${formatDisplayDate(selectedDate)} · ${foodLogs.length} item · ${summary.totalCalories} kkal`}
      />

      <ScrollView
        style={styles.flexOne}
        contentContainerStyle={styles.container}
      >
        <View
          style={[
            styles.groupedMealsCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          {MEAL_OPTIONS.map((meal, mealIdx) => {
            const items = foodLogs.filter((log) => log.mealType === meal.value);
            const mealCalories = Math.round(
              items.reduce((sum, item) => sum + item.calories, 0)
            );

            return (
              <View
                key={meal.value}
                style={
                  mealIdx < MEAL_OPTIONS.length - 1
                    ? {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: palette.separator,
                      }
                    : undefined
                }
              >
                <MealSection
                  mealType={meal.value}
                  title={meal.label}
                  totalCalories={mealCalories}
                  dailyTarget={dailyTarget}
                  items={items}
                  onDelete={confirmDelete}
                  onAdd={() => {
                    triggerSelectionHaptic();
                    router.push({
                      pathname: "/add-food",
                      params: { meal: meal.value },
                    });
                  }}
                />
              </View>
            );
          })}
        </View>

        <MyFoodsStrip
          subtitle="Ketuk 1x untuk langsung tambah ke hari ini"
          onSelectCandidate={(c) => void handleOneTapRelog(c)}
        />
      </ScrollView>

      <ConfirmModal
        visible={Boolean(pendingDeleteItem)}
        tone="danger"
        iconSf="trash.fill"
        iconMaterial="delete-outline"
        title="Hapus Catatan?"
        message="Catatan makanan berikut akan dihapus dari jurnal hari ini."
        confirmLabel="Hapus"
        cancelLabel="Batal"
        onCancel={() => {
          triggerSelectionHaptic();
          setPendingDeleteItem(null);
        }}
        onConfirm={handleConfirmDelete}
        previewContent={
          pendingDeleteItem ? (
            <View style={styles.confirmItemRow}>
              <FoodIconBadge foodName={pendingDeleteItem.foodName} size={32} />
              <View style={styles.flexOne}>
                <ThemedText
                  variant="body"
                  style={{ fontWeight: "700" }}
                  numberOfLines={1}
                >
                  {pendingDeleteItem.foodName}
                </ThemedText>
                <ThemedText variant="caption" numberOfLines={1}>
                  {pendingDeleteItem.portionLabel}
                </ThemedText>
              </View>
              <ThemedText
                variant="subhead"
                style={[
                  styles.tabularNum,
                  { color: palette.danger, fontWeight: "700" },
                ]}
              >
                {Math.round(pendingDeleteItem.calories)} kkal
              </ThemedText>
            </View>
          ) : null
        }
      />
    </View>
  );
}

function MealSection({
  mealType,
  title,
  totalCalories,
  dailyTarget,
  items,
  onAdd,
  onDelete,
}: {
  mealType: MealType;
  title: string;
  totalCalories: number;
  dailyTarget: number;
  items: FoodLog[];
  onAdd: () => void;
  onDelete: (item: FoodLog) => void;
}) {
  const { mode, palette } = useAppTheme();
  const visual = getMealVisual(mealType, mode);
  const mealShareMax = Math.max(250, Math.round(dailyTarget * 0.4));

  return (
    <View>
      <View style={styles.mealHeader}>
        <View style={styles.mealLeftBlock}>
          <View style={styles.mealTitleRow}>
            <View style={styles.mealIconWrap}>
              <PlatformIcon
                sf={visual.sf}
                material={visual.material}
                size={18}
                color={visual.accent}
              />
            </View>
            <View style={styles.flexOne}>
              <View style={styles.mealLabelLine}>
                <ThemedText variant="headline">{title}</ThemedText>
                <ThemedText variant="caption" style={styles.tabularNum}>
                  {items.length > 0
                    ? `${items.length} item · ${totalCalories} kkal`
                    : "0 kkal"}
                </ThemedText>
              </View>
              {totalCalories > 0 ? (
                <View style={styles.mealSubbarWrap}>
                  <ProgressBar
                    value={totalCalories}
                    max={mealShareMax}
                    color={palette.accent}
                    height={3}
                  />
                </View>
              ) : null}
            </View>
          </View>
        </View>

        <Pressable
          accessibilityLabel={`Tambah ke ${title}`}
          onPress={onAdd}
          style={({ pressed }) => [
            styles.addMiniBtn,
            {
              backgroundColor: palette.accentSoft,
              borderColor: palette.border,
            },
            pressed && styles.btnPressed,
          ]}
        >
          <PlatformIcon
            sf="plus"
            material="add"
            size={15}
            color={palette.accentText}
          />
          <ThemedText
            variant="caption"
            style={{ color: palette.accentText, fontWeight: "700" }}
          >
            Tambah
          </ThemedText>
        </Pressable>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyRow}>
          <ThemedText variant="caption">Belum ada catatan.</ThemedText>
        </View>
      ) : (
        items.map((item) => (
          <View
            key={item.id}
            style={[styles.foodRow, { borderTopColor: palette.separator }]}
          >
            <FoodIconBadge foodName={item.foodName} size={34} />

            <View style={styles.foodInfo}>
              <View style={styles.foodTitleRow}>
                <ThemedText
                  variant="body"
                  style={{ fontWeight: "600", flexShrink: 1 }}
                  numberOfLines={1}
                >
                  {item.foodName}
                </ThemedText>
                <View
                  style={[
                    styles.sourceTag,
                    { backgroundColor: palette.surfaceElevated },
                  ]}
                >
                  <ThemedText variant="caption" style={{ fontSize: 10 }}>
                    {getSourceBadge(item.source)}
                  </ThemedText>
                </View>
              </View>
              <ThemedText variant="caption" numberOfLines={1}>
                {item.portionLabel}
              </ThemedText>
              <CompactMacroIcons
                proteinG={item.proteinG}
                carbsG={item.carbsG}
                fatG={item.fatG}
              />
            </View>

            <View style={styles.foodRight}>
              <ThemedText
                variant="subhead"
                style={[styles.tabularNum, { fontWeight: "700" }]}
              >
                {Math.round(item.calories)} kkal
              </ThemedText>
              <Pressable
                accessibilityLabel={`Hapus ${item.foodName}`}
                hitSlop={8}
                onPress={() => onDelete(item)}
                style={({ pressed }) => [
                  styles.deleteBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <PlatformIcon
                  sf="trash"
                  material="delete-outline"
                  size={17}
                  color={palette.danger}
                />
              </Pressable>
            </View>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  groupedMealsCard: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    overflow: "hidden",
  },
  mealHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    gap: spacing.sm,
  },
  mealLeftBlock: {
    flex: 1,
  },
  mealTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  mealIconWrap: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  mealLabelLine: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: spacing.xs,
  },
  mealSubbarWrap: {
    marginTop: 5,
  },
  addMiniBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  emptyRow: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm + 4,
  },
  foodRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  foodInfo: {
    flex: 1,
    gap: 2,
  },
  foodTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  sourceTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.sm,
  },
  foodRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  deleteBtn: {
    padding: spacing.xs + 2,
    borderRadius: radius.sm,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  btnPressed: {
    opacity: 0.72,
  },
  confirmItemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
});
