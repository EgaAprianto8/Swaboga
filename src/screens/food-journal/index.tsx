import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { ConfirmModal } from "@/components/confirm-modal";
import { EditFoodLogModal } from "@/components/edit-food-log-modal";
import {
  CompactMacroIcons,
  FoodIconBadge,
} from "@/components/food-visuals";
import { MyFoodsStrip } from "@/components/my-foods-strip";
import { PlatformIcon } from "@/components/platform-icon";
import { ProgressBar } from "@/components/progress-bar";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useTodayKey } from "@/hooks/use-current-time";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { radius, spacing } from "@/theme";
import type {
  FoodLog,
  FoodLogUpdateInput,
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
  const todayKey = useTodayKey();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const {
    profile,
    selectedDate,
    foodLogs,
    summary,
    addFoodLog,
    relogFood,
    updateFoodLog,
    deleteFoodLog,
  } = useSwaboga();
  const [pendingDeleteItem, setPendingDeleteItem] = useState<FoodLog | null>(
    null
  );
  const [editingItem, setEditingItem] = useState<FoodLog | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [mealExpandOverrides, setMealExpandOverrides] = useState<
    Partial<Record<MealType, boolean>>
  >({});

  useEffect(() => {
    setMealExpandOverrides({});
  }, [selectedDate]);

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

  const handleSaveEdit = async (id: number, patch: FoodLogUpdateInput) => {
    setSavingEdit(true);
    try {
      const updated = await updateFoodLog(id, patch);
      setEditingItem(null);
      triggerSuccessHaptic();
      showToast(
        updated ? `"${updated.foodName}" diperbarui.` : "Catatan diperbarui.",
        "success"
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan perubahan makanan.",
        "error"
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const dailyTarget = profile?.dailyCalories ?? 2000;

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      <SubScreenHeader
        title="Jurnal Makan"
        subtitle={`${formatDisplayDate(selectedDate, todayKey)} · ${foodLogs.length} item · ${summary.totalCalories} kkal`}
      />

      <ScrollView
        style={styles.flexOne}
        contentContainerStyle={styles.container}
      >
        <View style={styles.mealCardsList}>
          {MEAL_OPTIONS.map((meal) => {
            const items = foodLogs.filter((log) => log.mealType === meal.value);
            const mealCalories = Math.round(
              items.reduce((sum, item) => sum + item.calories, 0)
            );
            const isExpanded =
              mealExpandOverrides[meal.value] ?? items.length > 0;

            return (
              <MealSection
                key={meal.value}
                mealType={meal.value}
                title={meal.label}
                totalCalories={mealCalories}
                dailyTarget={dailyTarget}
                items={items}
                isExpanded={isExpanded}
                onToggleExpand={() => {
                  triggerSelectionHaptic();
                  setMealExpandOverrides((prev) => ({
                    ...prev,
                    [meal.value]: !isExpanded,
                  }));
                }}
                onEdit={(item) => {
                  triggerSelectionHaptic();
                  setEditingItem(item);
                }}
                onDelete={confirmDelete}
                onAdd={() => {
                  triggerSelectionHaptic();
                  router.push({
                    pathname: "/add-food",
                    params: { meal: meal.value },
                  });
                }}
              />
            );
          })}
        </View>

        <MyFoodsStrip
          subtitle={`Ketuk 1x untuk langsung tambah ke ${selectedDate === todayKey ? "hari ini" : formatDisplayDate(selectedDate, todayKey)}`}
          onSelectCandidate={(c) => void handleOneTapRelog(c)}
        />
      </ScrollView>

      <EditFoodLogModal
        item={editingItem}
        saving={savingEdit}
        onCancel={() => {
          triggerSelectionHaptic();
          setEditingItem(null);
        }}
        onSave={(id, patch) => void handleSaveEdit(id, patch)}
      />

      <ConfirmModal
        visible={Boolean(pendingDeleteItem)}
        tone="danger"
        iconSf="trash.fill"
        iconMaterial="delete-outline"
        title="Hapus Catatan?"
        message="Catatan makanan berikut akan dihapus dari jurnal."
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
  isExpanded,
  onToggleExpand,
  onAdd,
  onEdit,
  onDelete,
}: {
  mealType: MealType;
  title: string;
  totalCalories: number;
  dailyTarget: number;
  items: FoodLog[];
  isExpanded: boolean;
  onToggleExpand: () => void;
  onAdd: () => void;
  onEdit: (item: FoodLog) => void;
  onDelete: (item: FoodLog) => void;
}) {
  const { mode, palette } = useAppTheme();
  const visual = getMealVisual(mealType, mode);
  const mealShareMax = Math.max(250, Math.round(dailyTarget * 0.4));

  return (
    <View
      style={[
        styles.mealCard,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
        },
      ]}
    >
      <View
        style={[
          styles.mealHeader,
          {
            backgroundColor: palette.surfaceElevated,
            borderLeftColor: visual.accent,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isExpanded ? `Tutup detail ${title}` : `Tampilkan detail ${title}`
          }
          accessibilityState={{ expanded: isExpanded }}
          onPress={onToggleExpand}
          style={({ pressed }) => [
            styles.mealLeftBlock,
            pressed && styles.btnPressed,
          ]}
        >
          <View style={styles.mealTitleRow}>
            <View
              style={[
                styles.mealIconWrap,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <PlatformIcon
                sf={visual.sf}
                material={visual.material}
                size={16}
                color={visual.accent}
              />
            </View>
            <View style={styles.flexOne}>
              <View style={styles.mealLabelLine}>
                <ThemedText variant="headline" numberOfLines={1}>
                  {title}
                </ThemedText>
                <ThemedText
                  variant="caption"
                  style={[
                    styles.tabularNum,
                    items.length > 0
                      ? { color: palette.textMuted, fontWeight: "600" }
                      : { color: palette.textSubtle },
                  ]}
                  numberOfLines={1}
                >
                  {items.length > 0
                    ? `${items.length} item · ${totalCalories} kkal`
                    : "Belum ada catatan"}
                </ThemedText>
              </View>
              {totalCalories > 0 ? (
                <View style={styles.mealSubbarWrap}>
                  <ProgressBar
                    value={totalCalories}
                    max={mealShareMax}
                    color={visual.accent}
                    height={3}
                  />
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>

        <View style={styles.mealHeaderActions}>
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
              size={14}
              color={palette.accentText}
            />
            <ThemedText
              variant="caption"
              style={{ color: palette.accentText, fontWeight: "700" }}
            >
              Tambah
            </ThemedText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isExpanded ? `Tutup detail ${title}` : `Tampilkan detail ${title}`
            }
            accessibilityState={{ expanded: isExpanded }}
            hitSlop={6}
            onPress={onToggleExpand}
            style={({ pressed }) => [
              styles.chevronBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
              pressed && styles.btnPressed,
            ]}
          >
            <PlatformIcon
              sf={isExpanded ? "chevron.up" : "chevron.down"}
              material={
                isExpanded ? "keyboard-arrow-up" : "keyboard-arrow-down"
              }
              size={18}
              color={palette.textMuted}
            />
          </Pressable>
        </View>
      </View>

      {isExpanded ? (
        <View
          style={[
            styles.mealDetailArea,
            {
              backgroundColor: palette.surface,
              borderTopColor: palette.border,
            },
          ]}
        >
          {items.length === 0 ? (
            <View style={styles.emptyRow}>
              <ThemedText
                variant="caption"
                style={{ color: palette.textSubtle }}
              >
                Belum ada catatan makanan untuk {title.toLowerCase()}.
              </ThemedText>
            </View>
          ) : (
            items.map((item, idx) => (
              <View
                key={item.id}
                style={[
                  styles.foodRow,
                  idx > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: palette.separator,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Ubah ${item.foodName}`}
                  onPress={() => onEdit(item)}
                  style={({ pressed }) => [
                    styles.foodRowMain,
                    pressed && styles.btnPressed,
                  ]}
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

                  <View style={styles.foodCalorieCol}>
                    <ThemedText
                      variant="subhead"
                      style={[styles.tabularNum, { fontWeight: "700" }]}
                    >
                      {Math.round(item.calories)} kkal
                    </ThemedText>
                    <View style={styles.editHintRow}>
                      <PlatformIcon
                        sf="pencil"
                        material="edit"
                        size={11}
                        color={palette.textSubtle}
                      />
                      <ThemedText
                        variant="caption"
                        style={{ color: palette.textSubtle, fontSize: 10 }}
                      >
                        Ubah
                      </ThemedText>
                    </View>
                  </View>
                </Pressable>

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
            ))
          )}
        </View>
      ) : null}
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
  mealCardsList: {
    gap: spacing.sm + 2,
  },
  mealCard: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    overflow: "hidden",
  },
  mealHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: spacing.md - 3,
    paddingRight: spacing.sm + 4,
    paddingVertical: spacing.sm + 4,
    borderLeftWidth: 3.5,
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
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  mealLabelLine: {
    gap: 1,
  },
  mealSubbarWrap: {
    marginTop: 5,
  },
  mealHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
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
  chevronBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  mealDetailArea: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  emptyRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
  },
  foodRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm + 2,
    gap: spacing.xs,
  },
  foodRowMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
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
  foodCalorieCol: {
    alignItems: "flex-end",
    gap: 2,
  },
  editHintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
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
