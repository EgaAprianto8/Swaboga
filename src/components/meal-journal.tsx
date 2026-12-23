import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { IconButton } from "@/components/controls";
import { EditFoodLogModal } from "@/components/edit-food-log-modal";
import { FoodArt } from "@/components/food-art";
import { Icon } from "@/components/icon";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import type {
  FoodLog,
  FoodLogUpdateInput,
  FoodSource,
  MealType,
} from "@/types/nutrition";
import { triggerSelectionHaptic, triggerSuccessHaptic } from "@/utils/haptics";
import { formatNumber } from "@/utils/number";
import { MEAL_OPTIONS } from "@/utils/nutrition";

const SOURCE_LABELS: Record<FoodSource, string> = {
  scan: "Foto AI",
  ai_text: "Teks AI",
  barcode: "Barcode",
  tkpi: "Lokal",
  preset: "Cepat",
  manual: "Manual",
};

/**
 * The selected day's food, grouped by meal. Beranda shows the latest meal open;
 * the journal opens every meal and adds macros, the source, and a delete button.
 */
export function MealJournal({ detailed = false }: { detailed?: boolean }) {
  const { selectedDate, foodLogs, addFoodLog, updateFoodLog, deleteFoodLog } =
    useSwaboga();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const router = useRouter();
  const [editingItem, setEditingItem] = useState<FoodLog | null>(null);
  const [saving, setSaving] = useState(false);
  // Keyed by date, so every day starts from its own default.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  const latestMeal = MEAL_OPTIONS.findLast((meal) =>
    foodLogs.some((log) => log.mealType === meal.value)
  )?.value;

  const handleDelete = async (item: FoodLog) => {
    setEditingItem(null);
    try {
      await deleteFoodLog(item.id);
    } catch {
      showToast("Gagal menghapus catatan.", "error");
      return;
    }
    showToast(`${item.foodName} dihapus.`, "info", {
      actionLabel: "Pulihkan",
      onAction: () => {
        const { id: _id, createdAt: _createdAt, ...input } = item;
        addFoodLog(input).catch(() =>
          showToast("Gagal memulihkan catatan.", "error")
        );
      },
    });
  };

  const handleSave = async (id: number, patch: FoodLogUpdateInput) => {
    setSaving(true);
    try {
      await updateFoodLog(id, patch);
      setEditingItem(null);
      triggerSuccessHaptic();
      showToast("Catatan diperbarui.");
    } catch (err) {
      setEditingItem(null);
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan perubahan.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const openAddFood = (meal: MealType) =>
    router.push({ pathname: "/add-food", params: { meal } });

  return (
    <View>
      {MEAL_OPTIONS.map((meal) => {
        const items = foodLogs.filter((log) => log.mealType === meal.value);
        const hasItems = items.length > 0;
        const key = `${selectedDate}:${meal.value}`;
        const open =
          hasItems && (toggled[key] ?? (detailed || meal.value === latestMeal));
        const total = items.reduce((sum, item) => sum + item.calories, 0);
        const info = !hasItems
          ? "Belum dicatat"
          : detailed
            ? `${items.length} makanan`
            : items.map((item) => item.foodName).join(", ");

        return (
          <View
            key={meal.value}
            style={[styles.meal, { borderBottomColor: palette.separator }]}
          >
            <View style={styles.mealRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                onPress={() => {
                  triggerSelectionHaptic();
                  if (hasItems) {
                    setToggled((prev) => ({ ...prev, [key]: !open }));
                  } else {
                    openAddFood(meal.value);
                  }
                }}
                style={({ pressed }) => [
                  styles.mealToggle,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.flexOne}>
                  <ThemedText variant="headline">{meal.label}</ThemedText>
                  <ThemedText variant="caption" numberOfLines={1}>
                    {info}
                  </ThemedText>
                </View>
                {hasItems ? (
                  <>
                    <ThemedText style={styles.mealTotal}>
                      {formatNumber(Math.round(total))}
                    </ThemedText>
                    <Icon
                      name={open ? "up" : "down"}
                      size={20}
                      color={palette.textMuted}
                    />
                  </>
                ) : null}
              </Pressable>
              <IconButton
                icon="plus"
                label={`Tambah ke ${meal.label}`}
                color={palette.accentText}
                onPress={() => openAddFood(meal.value)}
                style={styles.edgeButton}
              />
            </View>

            {open ? (
              <View style={styles.items}>
                {items.map((item) => (
                  <View key={item.id} style={styles.itemRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityHint="Buka untuk mengubah catatan"
                      onPress={() => {
                        triggerSelectionHaptic();
                        setEditingItem(item);
                      }}
                      style={({ pressed }) => [
                        styles.item,
                        pressed && styles.pressed,
                      ]}
                    >
                      <FoodArt foodName={item.foodName} />
                      <View style={styles.flexOne}>
                        <ThemedText
                          variant="subhead"
                          numberOfLines={2}
                          style={{ color: palette.text, fontWeight: "600" }}
                        >
                          {item.foodName}
                        </ThemedText>
                        <ThemedText style={[styles.small, { color: palette.textMuted }]}>
                          {detailed
                            ? `${item.portionLabel}, ${SOURCE_LABELS[item.source]}`
                            : item.portionLabel}
                        </ThemedText>
                        {detailed ? (
                          <ThemedText style={[styles.small, { color: palette.textMuted }]}>
                            {`P ${formatNumber(item.proteinG, 1)} g, K ${formatNumber(item.carbsG, 1)} g, L ${formatNumber(item.fatG, 1)} g`}
                          </ThemedText>
                        ) : null}
                      </View>
                      <ThemedText
                        variant="subhead"
                        style={{ color: palette.text, fontWeight: "600" }}
                      >
                        {formatNumber(Math.round(item.calories))}
                      </ThemedText>
                    </Pressable>
                    {detailed ? (
                      <IconButton
                        icon="trash"
                        label={`Hapus ${item.foodName}`}
                        iconSize={19}
                        color={palette.textMuted}
                        onPress={() => void handleDelete(item)}
                        style={styles.edgeButton}
                      />
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        );
      })}

      <EditFoodLogModal
        item={editingItem}
        saving={saving}
        onCancel={() => setEditingItem(null)}
        onDelete={(item) => void handleDelete(item)}
        onSave={(id, patch) => void handleSave(id, patch)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  meal: {
    borderBottomWidth: 1,
  },
  mealRow: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
  },
  mealToggle: {
    flex: 1,
    minWidth: 0,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  mealTotal: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
  },
  edgeButton: {
    marginRight: -10,
  },
  items: {
    paddingBottom: 8,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  item: {
    flex: 1,
    minWidth: 0,
    minHeight: 56,
    paddingVertical: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  small: {
    fontSize: 12,
    lineHeight: 17,
  },
  pressed: {
    opacity: 0.65,
  },
});
