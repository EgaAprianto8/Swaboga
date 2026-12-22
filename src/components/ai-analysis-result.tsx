import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import {
  CompactMacroIcons,
  FoodIconBadge,
} from "@/components/food-visuals";
import { MealSlotSelector } from "@/components/meal-slot-selector";
import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import {
  type AnalyzedFoodItem,
  type FoodPhotoAnalysisResult,
  rescaleAnalyzedItem,
} from "@/services/food-photo-analyzer";
import { resolveFoodTextToNutrition } from "@/services/food-text-resolver";
import { radius, spacing } from "@/theme";
import type { FoodSource, MealType } from "@/types/nutrition";
import { triggerSelectionHaptic, triggerSuccessHaptic } from "@/utils/haptics";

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
  onUpdateItemWeight: (index: number, item: AnalyzedFoodItem) => void;
  onRemoveItemAt: (index: number) => void;
  onReplaceItemAt?: (
    index: number,
    replacements: AnalyzedFoodItem[],
    source: FoodSource
  ) => void;
  apiKey?: string | null;
  mealType?: MealType;
  onChangeMealType?: (meal: MealType) => void;
}

export function AiFoodAnalysisView({
  analysis,
  items,
  multiplier,
  onChangeMultiplier,
  onUpdateItemField,
  onUpdateItemWeight,
  onRemoveItemAt,
  onReplaceItemAt,
  apiKey,
  mealType,
  onChangeMealType,
}: AiFoodAnalysisViewProps) {
  const { palette } = useAppTheme();
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [replaceQuery, setReplaceQuery] = useState("");
  const [replacingLoading, setReplacingLoading] = useState(false);
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [replaceNotice, setReplaceNotice] = useState<string | null>(null);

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

  const openReplacePanel = (idx: number) => {
    triggerSelectionHaptic();
    if (replacingIndex === idx) {
      setReplacingIndex(null);
      setReplaceError(null);
      return;
    }
    setEditingIndex(null);
    setReplacingIndex(idx);
    setReplaceQuery("");
    setReplaceError(null);
  };

  const handleApplyAiReplace = async (idx: number) => {
    if (!onReplaceItemAt || replacingLoading) return;
    setReplacingLoading(true);
    setReplaceError(null);
    try {
      const resolved = await resolveFoodTextToNutrition({
        rawText: replaceQuery,
        apiKey,
      });
      onReplaceItemAt(idx, resolved.analysis.items, resolved.source);
      const replacedName = resolved.analysis.items
        .map((it) => it.name)
        .join(" + ");
      setReplacingIndex(null);
      setReplaceQuery("");
      setReplaceNotice(
        `Item diganti ke "${replacedName}" (${resolved.source === "ai_text" ? "Teks AI" : "TKPI Lokal"}).`
      );
      triggerSuccessHaptic();
    } catch (err) {
      setReplaceError(
        err instanceof Error
          ? err.message
          : "Gagal menganalisis makanan pengganti."
      );
    } finally {
      setReplacingLoading(false);
    }
  };

  return (
    <View style={[styles.card, cardSurfaceStyle]}>
      <View style={styles.topMetaRow}>
        <ThemedText variant="caption" style={styles.metaUpper}>
          {items.length} ITEM — KETUK KALORI UNTUK UBAH BERAT
        </ThemedText>
        {analysis.confidence === "low" ? (
          <ThemedText variant="caption" style={{ color: palette.text }}>
            Porsi sulit dipastikan dari foto ini. Cek beratnya.
          </ThemedText>
        ) : null}
        {analysis.unmatchedFoods?.length ? (
          <ThemedText variant="caption" style={{ color: palette.text }}>
            Belum terhitung: {analysis.unmatchedFoods.join(", ")}.
          </ThemedText>
        ) : null}
        {analysis.modelUsed && analysis.notes ? (
          <ThemedText variant="caption" numberOfLines={3}>
            {analysis.notes}
          </ThemedText>
        ) : null}
        {replaceNotice ? (
          <View
            style={[
              styles.replaceNoticeBanner,
              {
                backgroundColor: palette.accentSoft,
                borderColor: palette.border,
              },
            ]}
          >
            <PlatformIcon
              sf="checkmark.circle.fill"
              material="check-circle"
              size={14}
              color={palette.accentText}
            />
            <ThemedText
              variant="caption"
              style={{
                color: palette.accentText,
                fontWeight: "600",
                flex: 1,
              }}
            >
              {replaceNotice}
            </ThemedText>
          </View>
        ) : null}
      </View>

      {items.map((item, idx) => {
        const isEditing = editingIndex === idx;
        const isReplacing = replacingIndex === idx;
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
                  {formatPortionWithGrams(item, multiplier)}
                </ThemedText>
                <CompactMacroIcons
                  proteinG={item.proteinG * multiplier}
                  carbsG={item.carbsG * multiplier}
                  fatG={item.fatG * multiplier}
                />
                {onReplaceItemAt ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Ubah ${item.name} via Teks AI`}
                    onPress={() => openReplacePanel(idx)}
                    style={({ pressed }) => [
                      styles.replaceChipTrigger,
                      {
                        backgroundColor: isReplacing
                          ? palette.accentSoft
                          : palette.surfaceElevated,
                        borderColor: isReplacing
                          ? palette.accent
                          : palette.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <PlatformIcon
                      sf="sparkles"
                      material="auto-awesome"
                      size={12}
                      color={
                        isReplacing ? palette.accentText : palette.accent
                      }
                    />
                    <ThemedText
                      variant="caption"
                      style={{
                        color: isReplacing
                          ? palette.accentText
                          : palette.textMuted,
                        fontWeight: "600",
                        fontSize: 11,
                      }}
                    >
                      {isReplacing ? "Tutup ubah AI" : "Ubah pakai Teks AI"}
                    </ThemedText>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.itemRight}>
                <Pressable
                  accessibilityLabel={`Edit berat dan gizi ${item.name}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setReplacingIndex(null);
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
                    setReplacingIndex(null);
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

            {isReplacing ? (
              <View
                style={[
                  styles.replaceAiBox,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.border,
                  },
                ]}
              >
                <ThemedText variant="caption" style={{ fontWeight: "600" }}>
                  Ganti item ini saja tanpa analisis ulang seluruh foto:
                </ThemedText>
                <View style={styles.replaceInputRow}>
                  <TextInput
                    value={replaceQuery}
                    onChangeText={(txt) => {
                      setReplaceQuery(txt);
                      if (replaceError) setReplaceError(null);
                    }}
                    placeholder={`Misal: ${item.name} 2 butir dengan bumbu`}
                    placeholderTextColor={palette.textSubtle}
                    returnKeyType="done"
                    onSubmitEditing={() => void handleApplyAiReplace(idx)}
                    editable={!replacingLoading}
                    style={[
                      styles.replaceInput,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.border,
                        color: palette.text,
                      },
                    ]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Terapkan penggantian item dengan Teks AI"
                    disabled={replacingLoading}
                    onPress={() => void handleApplyAiReplace(idx)}
                    style={({ pressed }) => [
                      styles.replaceSubmitBtn,
                      { backgroundColor: palette.accent },
                      pressed && styles.pressed,
                    ]}
                  >
                    {replacingLoading ? (
                      <ActivityIndicator size="small" color={palette.onTint} />
                    ) : (
                      <ThemedText
                        variant="caption"
                        style={{
                          color: palette.onTint,
                          fontWeight: "700",
                        }}
                      >
                        Ganti
                      </ThemedText>
                    )}
                  </Pressable>
                </View>

                {replaceError ? (
                  <ThemedText
                    variant="caption"
                    style={{ color: palette.danger }}
                  >
                    {replaceError}
                  </ThemedText>
                ) : (
                  <ThemedText variant="caption" style={{ fontSize: 11 }}>
                    Item lain pada hasil ini tetap utuh.
                  </ThemedText>
                )}
              </View>
            ) : null}

            {isEditing ? (
              <WeightField
                item={item}
                onChange={(next) => onUpdateItemWeight(idx, next)}
              />
            ) : null}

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

/** Adds the estimated weight to labels such as "1 centong" that lack one. */
function formatPortionWithGrams(
  item: AnalyzedFoodItem,
  multiplier: number
): string {
  const prefix = multiplier === 1 ? "" : `${multiplier}x `;
  if (
    item.estimatedGrams <= 0 ||
    /\d\s*(?:g|gr|gram|ml)\b/i.test(item.portionLabel)
  ) {
    return `${prefix}${item.portionLabel}`;
  }
  return `${prefix}${item.portionLabel} (${item.estimatedGrams} g)`;
}

/** Edits an item's weight and rescales its calories and macros to match. */
function WeightField({
  item,
  onChange,
}: {
  item: AnalyzedFoodItem;
  onChange: (next: AnalyzedFoodItem) => void;
}) {
  const { palette } = useAppTheme();
  const [draft, setDraft] = useState(String(item.estimatedGrams));
  const baseRef = useRef(item);
  const lastEmittedRef = useRef<AnalyzedFoodItem | null>(null);

  const handleChange = (text: string) => {
    setDraft(text);
    const grams = Number(text.replace(",", "."));
    if (!Number.isFinite(grams) || grams < 1) {
      return;
    }
    // A manual calorie or macro edit creates a new item, which becomes the base.
    if (item !== lastEmittedRef.current) {
      baseRef.current = item;
    }
    const next = rescaleAnalyzedItem(baseRef.current, grams);
    lastEmittedRef.current = next;
    onChange(next);
  };

  return (
    <View style={styles.weightRow}>
      <ThemedText variant="caption">Berat (g)</ThemedText>
      <TextInput
        accessibilityLabel={`Berat ${item.name} dalam gram`}
        value={draft}
        onChangeText={handleChange}
        onBlur={() => setDraft(String(item.estimatedGrams))}
        keyboardType="decimal-pad"
        selectTextOnFocus
        style={[
          styles.miniInput,
          styles.weightInput,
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
  // Keeps partial input such as "12," on screen until the field loses focus.
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <View style={styles.miniField}>
      <ThemedText variant="caption" style={{ fontSize: 11 }}>
        {label}
      </ThemedText>
      <TextInput
        value={draft ?? String(value)}
        onChangeText={(text) => {
          setDraft(text);
          onChange(text.replace(",", "."));
        }}
        onBlur={() => setDraft(null)}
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
    gap: 6,
  },
  metaUpper: {
    fontWeight: "700",
    letterSpacing: 0.4,
    fontSize: 11,
  },
  replaceNoticeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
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
  replaceChipTrigger: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    marginTop: 2,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  replaceAiBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.sm,
    gap: 6,
  },
  replaceInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  replaceInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    fontSize: 14,
  },
  replaceSubmitBtn: {
    minWidth: 64,
    minHeight: 36,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.72,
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
  weightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: 2,
  },
  weightInput: {
    minWidth: 84,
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
