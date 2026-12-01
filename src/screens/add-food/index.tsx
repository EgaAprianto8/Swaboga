import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { colors, radius, spacing, useBrandColors } from "@/theme";
import type { FoodSource, MealType } from "@/types/nutrition";
import {
  MEAL_OPTIONS,
  QUICK_FOOD_PRESETS,
  type QuickFoodPreset,
} from "@/utils/nutrition";

const MULTIPLIERS = [0.5, 1, 1.5, 2] as const;

function parseMealParam(value: string | string[] | undefined): MealType {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (
    candidate === "breakfast" ||
    candidate === "lunch" ||
    candidate === "dinner" ||
    candidate === "snack"
  ) {
    return candidate;
  }
  return "lunch";
}

export function AddFoodScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ meal?: string }>();
  const brand = useBrandColors();
  const { selectedDate, addFoodLog } = useSwaboga();

  const [mealType, setMealType] = useState<MealType>(() =>
    parseMealParam(params.meal)
  );
  const [foodName, setFoodName] = useState("");
  const [portionLabel, setPortionLabel] = useState("1 porsi");
  const [caloriesText, setCaloriesText] = useState("");
  const [proteinText, setProteinText] = useState("0");
  const [carbsText, setCarbsText] = useState("0");
  const [fatText, setFatText] = useState("0");
  const [source, setSource] = useState<FoodSource>("manual");
  const [selectedPreset, setSelectedPreset] = useState<QuickFoodPreset | null>(
    null
  );
  const [multiplier, setMultiplier] = useState<number>(1);
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const applyPreset = (preset: QuickFoodPreset, factor: number) => {
    setSelectedPreset(preset);
    setMultiplier(factor);
    setSource("preset");
    setFoodName(preset.name);
    setPortionLabel(
      factor === 1 ? preset.portionLabel : `${factor}x ${preset.portionLabel}`
    );
    setCaloriesText(String(Math.round(preset.calories * factor)));
    setProteinText(String(Math.round(preset.proteinG * factor * 10) / 10));
    setCarbsText(String(Math.round(preset.carbsG * factor * 10) / 10));
    setFatText(String(Math.round(preset.fatG * factor * 10) / 10));
    setErrorText(null);
  };

  const handleSave = async () => {
    const cleanName = foodName.trim();
    const calories = Number(caloriesText);
    const proteinG = Number(proteinText || "0");
    const carbsG = Number(carbsText || "0");
    const fatG = Number(fatText || "0");

    if (!cleanName) {
      setErrorText("Nama makanan wajib diisi.");
      return;
    }
    if (!Number.isFinite(calories) || calories <= 0 || calories > 6000) {
      setErrorText("Kalori harus berupa angka lebih dari 0 (maks 6000 kkal).");
      return;
    }
    if (
      !Number.isFinite(proteinG) ||
      proteinG < 0 ||
      !Number.isFinite(carbsG) ||
      carbsG < 0 ||
      !Number.isFinite(fatG) ||
      fatG < 0
    ) {
      setErrorText("Nilai protein, karbohidrat, dan lemak tidak boleh negatif.");
      return;
    }

    setErrorText(null);
    setSaving(true);
    try {
      await addFoodLog({
        dateKey: selectedDate,
        mealType,
        foodName: cleanName,
        portionLabel: portionLabel.trim() || "1 porsi",
        calories: Math.round(calories),
        proteinG: Math.round(proteinG * 10) / 10,
        carbsG: Math.round(carbsG * 10) / 10,
        fatG: Math.round(fatG * 10) / 10,
        source,
      });
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan catatan makanan."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {/* Meal type selector */}
      <View style={styles.card}>
        <ThemedText variant="headline">Waktu Makan</ThemedText>
        <View style={styles.chipWrap}>
          {MEAL_OPTIONS.map((opt) => {
            const active = mealType === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setMealType(opt.value)}
                style={[
                  styles.chip,
                  active && {
                    backgroundColor: brand.accent,
                    borderColor: brand.accent,
                  },
                ]}
              >
                <ThemedText
                  variant="subhead"
                  style={{
                    color: active ? colors.onTint : colors.label,
                    fontWeight: "600",
                  }}
                >
                  {opt.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Quick Indonesian presets */}
      <View style={styles.card}>
        <ThemedText variant="headline">Pilihan Cepat Makanan Lokal</ThemedText>
        <ThemedText variant="caption">
          Ketuk salah satu menu untuk mengisi nilai gizi otomatis, lalu sesuaikan
          jika perlu.
        </ThemedText>
        <View style={styles.chipWrap}>
          {QUICK_FOOD_PRESETS.map((preset) => {
            const active = selectedPreset?.name === preset.name;
            return (
              <Pressable
                key={preset.name}
                onPress={() => applyPreset(preset, 1)}
                style={[
                  styles.presetChip,
                  active && {
                    backgroundColor: brand.accentSoft,
                    borderColor: brand.accent,
                  },
                ]}
              >
                <ThemedText
                  variant="subhead"
                  style={{
                    fontWeight: "600",
                    color: active ? brand.accentText : colors.label,
                  }}
                >
                  {preset.name}
                </ThemedText>
                <ThemedText
                  variant="caption"
                  style={active ? { color: brand.accentText } : undefined}
                >
                  {preset.calories} kkal
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        {selectedPreset ? (
          <View style={styles.multiplierRow}>
            <ThemedText variant="caption">Skala Porsi:</ThemedText>
            {MULTIPLIERS.map((factor) => {
              const active = multiplier === factor;
              return (
                <Pressable
                  key={factor}
                  onPress={() => applyPreset(selectedPreset, factor)}
                  style={[
                    styles.scaleBtn,
                    active && {
                      backgroundColor: brand.accent,
                      borderColor: brand.accent,
                    },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    style={{
                      color: active ? colors.onTint : colors.label,
                      fontWeight: "600",
                    }}
                  >
                    {factor}x
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      {/* Manual input form */}
      <View style={styles.card}>
        <ThemedText variant="headline">Detail Asupan</ThemedText>

        <View style={styles.field}>
          <ThemedText variant="caption">Nama Makanan</ThemedText>
          <TextInput
            value={foodName}
            onChangeText={(text) => {
              setFoodName(text);
              setSource("manual");
            }}
            placeholder="Misal: Nasi Ayam Bakar"
            placeholderTextColor={colors.secondaryLabel}
            style={styles.input}
          />
        </View>

        <View style={styles.twoCol}>
          <View style={[styles.field, styles.flexOne]}>
            <ThemedText variant="caption">Porsi</ThemedText>
            <TextInput
              value={portionLabel}
              onChangeText={setPortionLabel}
              placeholder="1 piring"
              placeholderTextColor={colors.secondaryLabel}
              style={styles.input}
            />
          </View>
          <View style={[styles.field, styles.flexOne]}>
            <ThemedText variant="caption">Kalori (kkal)</ThemedText>
            <TextInput
              value={caloriesText}
              onChangeText={setCaloriesText}
              keyboardType="numeric"
              placeholder="450"
              placeholderTextColor={colors.secondaryLabel}
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.threeCol}>
          <View style={[styles.field, styles.flexOne]}>
            <ThemedText variant="caption">Protein (g)</ThemedText>
            <TextInput
              value={proteinText}
              onChangeText={setProteinText}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
          <View style={[styles.field, styles.flexOne]}>
            <ThemedText variant="caption">Karbo (g)</ThemedText>
            <TextInput
              value={carbsText}
              onChangeText={setCarbsText}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
          <View style={[styles.field, styles.flexOne]}>
            <ThemedText variant="caption">Lemak (g)</ThemedText>
            <TextInput
              value={fatText}
              onChangeText={setFatText}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
        </View>
      </View>

      {errorText ? (
        <View
          style={[styles.errorBanner, { backgroundColor: brand.dangerSoft }]}
        >
          <ThemedText variant="subhead" style={{ color: brand.danger }}>
            {errorText}
          </ThemedText>
        </View>
      ) : null}

      <Button
        title="Simpan ke Catatan Harian"
        size="lg"
        loading={saving}
        onPress={() => void handleSave()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.systemBackground,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  card: {
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  presetChip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    gap: 2,
  },
  multiplierRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  scaleBtn: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  field: {
    gap: spacing.xs,
  },
  twoCol: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  threeCol: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  flexOne: {
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.separator,
    borderRadius: radius.sm,
    borderCurve: "continuous",
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm + 2,
    fontSize: 16,
    color: colors.label,
    backgroundColor: colors.systemBackground,
  },
  errorBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
});
