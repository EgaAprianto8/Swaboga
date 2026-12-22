import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { FoodIconBadge } from "@/components/food-visuals";
import { MealSlotSelector } from "@/components/meal-slot-selector";
import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import type { FoodLog, FoodLogUpdateInput, MealType } from "@/types/nutrition";
import { triggerSelectionHaptic } from "@/utils/haptics";

const QUICK_SCALES = [0.5, 1, 1.5, 2] as const;

interface EditFoodLogModalProps {
  item: FoodLog | null;
  saving?: boolean;
  onCancel: () => void;
  onSave: (id: number, patch: FoodLogUpdateInput) => void;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function parseNumericField(raw: string, fallback: number): number {
  const cleaned = raw.trim().replace(",", ".");
  if (!cleaned) return fallback;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

/**
 * Theme-matched modal for editing a logged meal item's name, portion, meal slot,
 * calories, and macronutrients directly inside Jurnal Makan.
 */
export function EditFoodLogModal({
  item,
  saving = false,
  onCancel,
  onSave,
}: EditFoodLogModalProps) {
  const { isDark, palette } = useAppTheme();

  const [mealType, setMealType] = useState<MealType>("lunch");
  const [foodName, setFoodName] = useState("");
  const [portionLabel, setPortionLabel] = useState("");
  const [caloriesText, setCaloriesText] = useState("");
  const [proteinText, setProteinText] = useState("");
  const [carbsText, setCarbsText] = useState("");
  const [fatText, setFatText] = useState("");
  const [selectedScale, setSelectedScale] = useState<number | null>(1);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setMealType(item.mealType);
    setFoodName(item.foodName);
    setPortionLabel(item.portionLabel);
    setCaloriesText(String(Math.round(item.calories)));
    setProteinText(String(round1(item.proteinG)));
    setCarbsText(String(round1(item.carbsG)));
    setFatText(String(round1(item.fatG)));
    setSelectedScale(1);
    setErrorText(null);
  }, [item]);

  if (!item) {
    return null;
  }

  const handleScale = (factor: number) => {
    triggerSelectionHaptic();
    setSelectedScale(factor);
    setPortionLabel(
      factor === 1 ? item.portionLabel : `${factor}x (${item.portionLabel})`
    );
    setCaloriesText(String(Math.round(item.calories * factor)));
    setProteinText(String(round1(item.proteinG * factor)));
    setCarbsText(String(round1(item.carbsG * factor)));
    setFatText(String(round1(item.fatG * factor)));
  };

  const handleSubmit = () => {
    const cleanName = foodName.trim();
    if (!cleanName) {
      setErrorText("Nama makanan tidak boleh kosong.");
      return;
    }
    const kcal = Math.round(parseNumericField(caloriesText, Number.NaN));
    if (!Number.isFinite(kcal) || kcal < 0 || kcal > 5000) {
      setErrorText("Masukkan nilai kalori antara 0 hingga 5000 kkal.");
      return;
    }

    onSave(item.id, {
      mealType,
      foodName: cleanName,
      portionLabel: portionLabel.trim() || item.portionLabel,
      calories: kcal,
      proteinG: round1(parseNumericField(proteinText, item.proteinG)),
      carbsG: round1(parseNumericField(carbsText, item.carbsG)),
      fatG: round1(parseNumericField(fatText, item.fatG)),
    });
  };

  const webBackdropBlur =
    Platform.OS === "web"
      ? ({
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
        } as unknown as Record<string, string>)
      : undefined;

  const inputStyle = {
    backgroundColor: palette.surfaceElevated,
    borderColor: palette.border,
    color: palette.text,
  };

  return (
    <Modal
      visible={Boolean(item)}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.overlayRoot}
      >
        <Pressable
          accessibilityLabel="Tutup editor makanan"
          onPress={onCancel}
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: isDark
                ? "rgba(5, 7, 10, 0.76)"
                : "rgba(17, 24, 39, 0.46)",
            },
            webBackdropBlur,
          ]}
        />

        <View
          accessibilityViewIsModal
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <FoodIconBadge
              foodName={foodName.trim() || item.foodName}
              size={36}
            />
            <View style={styles.flexOne}>
              <ThemedText variant="headline">Edit Catatan Makanan</ThemedText>
              <ThemedText variant="caption" numberOfLines={1}>
                Sesuaikan porsi, kalori, dan makro
              </ThemedText>
            </View>
            <Pressable
              accessibilityLabel="Tutup"
              hitSlop={8}
              onPress={onCancel}
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <PlatformIcon
                sf="xmark"
                material="close"
                size={16}
                color={palette.textMuted}
              />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.formBody}
          >
            <MealSlotSelector value={mealType} onChange={setMealType} compact />

            <View style={styles.field}>
              <ThemedText variant="caption">Nama Makanan</ThemedText>
              <TextInput
                value={foodName}
                onChangeText={setFoodName}
                placeholder="Misal: Telur Balado"
                placeholderTextColor={palette.textSubtle}
                style={[styles.input, inputStyle]}
              />
            </View>

            <View style={styles.scaleRow}>
              <ThemedText variant="caption">Skala cepat:</ThemedText>
              {QUICK_SCALES.map((factor) => {
                const active = selectedScale === factor;
                return (
                  <Pressable
                    key={factor}
                    onPress={() => handleScale(factor)}
                    style={[
                      styles.scaleChip,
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

            <View style={styles.twoCol}>
              <View style={[styles.field, styles.flexOne]}>
                <ThemedText variant="caption">Porsi / Keterangan</ThemedText>
                <TextInput
                  value={portionLabel}
                  onChangeText={setPortionLabel}
                  placeholder="1 butir dengan bumbu"
                  placeholderTextColor={palette.textSubtle}
                  style={[styles.input, inputStyle]}
                />
              </View>
              <View style={[styles.field, styles.kcalField]}>
                <ThemedText variant="caption">Kalori (kkal)</ThemedText>
                <TextInput
                  value={caloriesText}
                  onChangeText={(txt) => {
                    setSelectedScale(null);
                    setCaloriesText(txt.replace(/[^\d]/g, ""));
                  }}
                  keyboardType="number-pad"
                  placeholderTextColor={palette.textSubtle}
                  style={[styles.input, styles.tabularNum, inputStyle]}
                />
              </View>
            </View>

            <View style={styles.twoCol}>
              <View style={[styles.field, styles.flexOne]}>
                <ThemedText variant="caption" style={{ color: palette.protein }}>
                  Protein (g)
                </ThemedText>
                <TextInput
                  value={proteinText}
                  onChangeText={(txt) => {
                    setSelectedScale(null);
                    setProteinText(txt);
                  }}
                  keyboardType="decimal-pad"
                  placeholderTextColor={palette.textSubtle}
                  style={[styles.input, styles.tabularNum, inputStyle]}
                />
              </View>
              <View style={[styles.field, styles.flexOne]}>
                <ThemedText variant="caption" style={{ color: palette.carbs }}>
                  Karbo (g)
                </ThemedText>
                <TextInput
                  value={carbsText}
                  onChangeText={(txt) => {
                    setSelectedScale(null);
                    setCarbsText(txt);
                  }}
                  keyboardType="decimal-pad"
                  placeholderTextColor={palette.textSubtle}
                  style={[styles.input, styles.tabularNum, inputStyle]}
                />
              </View>
              <View style={[styles.field, styles.flexOne]}>
                <ThemedText variant="caption" style={{ color: palette.fat }}>
                  Lemak (g)
                </ThemedText>
                <TextInput
                  value={fatText}
                  onChangeText={(txt) => {
                    setSelectedScale(null);
                    setFatText(txt);
                  }}
                  keyboardType="decimal-pad"
                  placeholderTextColor={palette.textSubtle}
                  style={[styles.input, styles.tabularNum, inputStyle]}
                />
              </View>
            </View>

            {errorText ? (
              <View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: palette.dangerSoft,
                    borderColor: palette.danger,
                  },
                ]}
              >
                <ThemedText variant="caption" style={{ color: palette.danger }}>
                  {errorText}
                </ThemedText>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.actionsRow}>
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                  borderWidth: 1,
                },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText variant="subhead" style={{ fontWeight: "600" }}>
                Batal
              </ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={handleSubmit}
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: palette.accent },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText
                variant="subhead"
                style={{ fontWeight: "700", color: palette.onTint }}
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
  },
  card: {
    zIndex: 1,
    width: "100%",
    maxWidth: 390,
    maxHeight: "88%",
    borderRadius: radius.lg + 4,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.md,
    shadowColor: "#000000",
    shadowOpacity: 0.28,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  flexOne: {
    flex: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  formBody: {
    gap: spacing.sm + 2,
    paddingBottom: spacing.xs,
  },
  field: {
    gap: 4,
  },
  kcalField: {
    width: 112,
  },
  twoCol: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.sm,
    borderCurve: "continuous",
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 10,
    minHeight: 42,
    fontSize: 15,
    includeFontPadding: false,
  },
  scaleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  scaleChip: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  actionsRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  pressed: {
    opacity: 0.78,
  },
});
