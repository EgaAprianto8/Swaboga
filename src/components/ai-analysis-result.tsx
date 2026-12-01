import { useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import {
  CompactMacroIcons,
  FoodIconBadge,
} from "@/components/food-visuals";
import { MealSlotSelector } from "@/components/meal-slot-selector";
import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import type {
  AnalyzedFoodItem,
  FoodPhotoAnalysisResult,
} from "@/services/food-photo-analyzer";
import { radius, spacing } from "@/theme";
import type { MealType } from "@/types/nutrition";
import { triggerSelectionHaptic } from "@/utils/haptics";

const MULTIPLIERS = [0.5, 1, 1.5, 2] as const;

interface AiFoodAnalysisViewProps {
  analysis: FoodPhotoAnalysisResult;
  items: AnalyzedFoodItem[];
  multiplier: number;
  onChangeMultiplier: (factor: number) => void;
  onUpdateItemField: (
    index: number,
    field: "calories" | "proteinG" | "carbsG" | "fatG",
    raw: string
  ) => void;
  onRemoveItemAt: (index: number) => void;
  mealType?: MealType;
  onChangeMealType?: (meal: MealType) => void;
}

export function AiFoodAnalysisView({
  analysis,
  items,
  multiplier,
  onChangeMultiplier,
  onUpdateItemField,
  onRemoveItemAt,
  mealType,
  onChangeMealType,
}: AiFoodAnalysisViewProps) {
  const { palette } = useAppTheme();
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const totals = useMemo(
    () =>
      items.reduce(
        (acc, item) => {
          acc.calories += item.calories * multiplier;
          acc.proteinG += item.proteinG * multiplier;
          acc.carbsG += item.carbsG * multiplier;
          acc.fatG += item.fatG * multiplier;
          return acc;
        },
        { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
      ),
    [items, multiplier]
  );

  const cardSurfaceStyle = {
    backgroundColor: palette.surface,
    borderColor: palette.border,
  };

  return (
    <View style={[styles.card, cardSurfaceStyle]}>
      <View style={styles.topMetaRow}>
        <ThemedText variant="caption" style={styles.metaUpper}>
          {items.length} ITEM DITEMUKAN — KETUK KALORI UNTUK EDIT
        </ThemedText>
      </View>

      {items.map((item, idx) => {
        const isEditing = editingIndex === idx;
        const scaledCalories = Math.round(item.calories * multiplier);

        return (
          <View
            key={`${item.name}-${idx}`}
            style={[
              styles.itemRow,
              idx < items.length - 1 && {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: palette.separator,
              },
            ]}
          >
            <View style={styles.itemMainRow}>
              <FoodIconBadge foodName={item.name} size={38} />

              <View style={styles.itemCenter}>
                <ThemedText
                  variant="body"
                  style={{ fontWeight: "700" }}
                  numberOfLines={1}
                >
                  {item.name}
                </ThemedText>
                <ThemedText variant="caption" numberOfLines={1}>
                  {item.portionLabel}
                </ThemedText>
                <CompactMacroIcons
                  proteinG={item.proteinG * multiplier}
                  carbsG={item.carbsG * multiplier}
                  fatG={item.fatG * multiplier}
                />
              </View>

              <View style={styles.itemRight}>
                <Pressable
                  accessibilityLabel={`Edit kalori ${item.name}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setEditingIndex(isEditing ? null : idx);
                  }}
                  style={styles.calorieTapTarget}
                >
                  <ThemedText
                    variant="headline"
                    style={[styles.tabularNum, { fontSize: 18 }]}
                  >
                    {scaledCalories}
                  </ThemedText>
                  <PlatformIcon
                    sf="pencil"
                    material="edit"
                    size={13}
                    color={isEditing ? palette.accentText : palette.textSubtle}
                  />
                  <ThemedText variant="caption">kkal</ThemedText>
                </Pressable>

                <Pressable
                  accessibilityLabel={`Hapus ${item.name}`}
                  hitSlop={6}
                  onPress={() => {
                    setEditingIndex(null);
                    onRemoveItemAt(idx);
                  }}
                  style={styles.removeBtn}
                >
                  <PlatformIcon
                    sf="xmark"
                    material="close"
                    size={16}
                    color={palette.textMuted}
                  />
                </Pressable>
              </View>
            </View>

            {isEditing ? (
              <View style={styles.editGrid}>
                <MiniNumberField
                  label="Kkal"
                  value={item.calories}
                  onChange={(v) => onUpdateItemField(idx, "calories", v)}
                />
                <MiniNumberField
                  label="P (g)"
                  value={item.proteinG}
                  onChange={(v) => onUpdateItemField(idx, "proteinG", v)}
                />
                <MiniNumberField
                  label="K (g)"
                  value={item.carbsG}
                  onChange={(v) => onUpdateItemField(idx, "carbsG", v)}
                />
                <MiniNumberField
                  label="L (g)"
                  value={item.fatG}
                  onChange={(v) => onUpdateItemField(idx, "fatG", v)}
                />
              </View>
            ) : null}
          </View>
        );
      })}

      {/* Clean Total Summary Footer with understated iconized macros */}
      <View style={[styles.totalBar, { borderTopColor: palette.separator }]}>
        <View style={styles.totalLeft}>
          <ThemedText variant="caption" style={styles.totalUpper}>
            TOTAL
          </ThemedText>
          <CompactMacroIcons
            proteinG={totals.proteinG}
            carbsG={totals.carbsG}
            fatG={totals.fatG}
          />
        </View>

        <View style={styles.totalRight}>
          <PlatformIcon
            sf="flame.fill"
            material="local-fire-department"
            size={18}
            color={palette.accent}
          />
          <ThemedText
            variant="title"
            style={[styles.tabularNum, { fontWeight: "700" }]}
          >
            {Math.round(totals.calories)}
          </ThemedText>
          <ThemedText variant="subhead">kkal</ThemedText>
        </View>
      </View>

      <View style={styles.controlsDivider}>
        <View style={styles.chipRow}>
          <ThemedText variant="caption">Porsi:</ThemedText>
          {MULTIPLIERS.map((factor) => {
            const active = multiplier === factor;
            return (
              <Pressable
                key={factor}
                onPress={() => {
                  triggerSelectionHaptic();
                  onChangeMultiplier(factor);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active
                      ? palette.accent
                      : palette.surfaceElevated,
                    borderColor: active ? palette.accent : palette.border,
                  },
                ]}
              >
                <ThemedText
                  variant="caption"
                  style={{
                    color: active ? palette.onTint : palette.text,
                    fontWeight: "700",
                  }}
                >
                  {factor}x
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        {mealType && onChangeMealType ? (
          <MealSlotSelector
            value={mealType}
            onChange={onChangeMealType}
            compact
          />
        ) : null}
      </View>
    </View>
  );
}

function MiniNumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (text: string) => void;
}) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.miniField}>
      <ThemedText variant="caption" style={{ fontSize: 11 }}>
        {label}
      </ThemedText>
      <TextInput
        value={String(value)}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        style={[
          styles.miniInput,
          {
            backgroundColor: palette.surfaceElevated,
            borderColor: palette.border,
            color: palette.text,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  topMetaRow: {
    paddingBottom: 2,
  },
  metaUpper: {
    fontWeight: "700",
    letterSpacing: 0.4,
    fontSize: 11,
  },
  itemRow: {
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  itemMainRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
  },
  itemCenter: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  itemRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  calorieTapTarget: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
  removeBtn: {
    padding: 4,
  },
  editGrid: {
    flexDirection: "row",
    gap: spacing.xs + 2,
    paddingTop: 2,
  },
  miniField: {
    flex: 1,
    gap: 2,
  },
  miniInput: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs + 4,
    paddingVertical: spacing.xs + 2,
    fontSize: 14,
  },
  totalBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm + 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  totalLeft: {
    flex: 1,
    gap: 4,
  },
  totalUpper: {
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  totalRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  controlsDivider: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  chip: {
    paddingVertical: spacing.xs + 1,
    paddingHorizontal: spacing.sm + 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
});
