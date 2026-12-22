import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { AiFoodAnalysisView } from "@/components/ai-analysis-result";
import { Button } from "@/components/button";
import { FoodIconBadge } from "@/components/food-visuals";
import { MealSlotSelector } from "@/components/meal-slot-selector";
import { MyFoodsStrip } from "@/components/my-foods-strip";
import { PlatformIcon } from "@/components/platform-icon";
import { ScreenHeader } from "@/components/screen-header";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useCurrentTime } from "@/hooks/use-current-time";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { getStoredGeminiApiKey } from "@/services/api-key-storage";
import {
  type AnalyzedFoodItem,
  type FoodPhotoAnalysisResult,
  replaceAnalyzedItemAt,
} from "@/services/food-photo-analyzer";
import { resolveFoodTextToNutrition } from "@/services/food-text-resolver";
import { radius, spacing } from "@/theme";
import type {
  FoodSource,
  MealType,
  QuickFoodCandidate,
} from "@/types/nutrition";
import { MAX_FOOD_TEXT_LENGTH } from "@/utils/ai-guard";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/utils/haptics";
import {
  inferDefaultMealType,
  parseMealParamOrDefault,
} from "@/utils/my-foods";
import { goBackOrHome } from "@/utils/navigation";
import { MEAL_OPTIONS } from "@/utils/nutrition";
import { parseDecimalInput } from "@/utils/number";
import {
  type CustomQuickFoodItem,
  pickQuickFoodHistorySuggestions,
} from "@/utils/quick-foods";

type InputMode = "smart" | "manual";

const MULTIPLIERS = [0.5, 1, 1.5, 2] as const;
const SMART_LOG_EXAMPLES = [
  "Nasi putih 1 centong, ayam goreng & sambal",
  "2 telur dadar, roti putih & susu sapi",
  "Tempe goreng 2 potong, sayur bayam & pisang",
] as const;

function parseTabParam(value: string | string[] | undefined): InputMode {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (candidate === "manual") return "manual";
  return "smart";
}

export function AddFoodScreen({
  isTabScreen = false,
}: {
  isTabScreen?: boolean;
}) {
  const router = useRouter();
  const params = useLocalSearchParams<{ meal?: string; tab?: string }>();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const {
    selectedDate,
    recentFoods,
    frequentFoods,
    customQuickFoods,
    addFoodLog,
    addCustomQuickFood,
    removeCustomQuickFood,
    relogFood,
  } = useSwaboga();

  const [mode, setMode] = useState<InputMode>(() => parseTabParam(params.tab));
  // The tab stays mounted all day, so its meal follows the clock until picked.
  const now = useCurrentTime();
  const [pickedMeal, setPickedMeal] = useState<MealType | null>(() =>
    isTabScreen ? null : parseMealParamOrDefault(params.meal)
  );
  const mealType = pickedMeal ?? inferDefaultMealType(now);

  // Smart natural-language logger state (Cloud AI + silent local TKPI fallback)
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [queryText, setQueryText] = useState("");
  const [showExamples, setShowExamples] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<FoodPhotoAnalysisResult | null>(null);
  const [parsedItems, setParsedItems] = useState<AnalyzedFoodItem[]>([]);
  const [portionMultiplier, setPortionMultiplier] = useState<number>(1);
  const [analysisSource, setAnalysisSource] = useState<FoodSource>("ai_text");

  // Manual entry state
  const [foodName, setFoodName] = useState("");
  const [portionLabel, setPortionLabel] = useState("1 porsi");
  const [caloriesText, setCaloriesText] = useState("");
  const [proteinText, setProteinText] = useState("0");
  const [carbsText, setCarbsText] = useState("0");
  const [fatText, setFatText] = useState("0");
  const [manualSource, setManualSource] = useState<FoodSource>("manual");
  const [selectedPreset, setSelectedPreset] =
    useState<CustomQuickFoodItem | null>(null);
  const [presetMultiplier, setPresetMultiplier] = useState<number>(1);
  const [saveAsQuickPick, setSaveAsQuickPick] = useState(false);
  const [showHistorySuggestions, setShowHistorySuggestions] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getStoredGeminiApiKey()
        .then((stored) => {
          if (active) setApiKey(stored);
        })
        .catch(() => {
          // Safe fallback: offline matcher works without stored key.
        });
      return () => {
        active = false;
      };
    }, [])
  );

  const activeMealLabel =
    MEAL_OPTIONS.find((opt) => opt.value === mealType)?.label ?? "Makan";

  const resetManualForm = () => {
    setFoodName("");
    setPortionLabel("1 porsi");
    setCaloriesText("");
    setProteinText("0");
    setCarbsText("0");
    setFatText("0");
    setManualSource("manual");
    setSelectedPreset(null);
    setPresetMultiplier(1);
    setSaveAsQuickPick(false);
  };

  const finishLogging = (toastMessage: string) => {
    triggerSuccessHaptic();
    showToast(toastMessage);
    if (isTabScreen) {
      setQueryText("");
      setAnalysis(null);
      setParsedItems([]);
      setPickedMeal(null);
      resetManualForm();
      router.replace("/");
    } else {
      goBackOrHome(router);
    }
  };

  const handleOneTapRelog = async (candidate: QuickFoodCandidate) => {
    setErrorText(null);
    setSaving(true);
    try {
      await relogFood(candidate, mealType);
      finishLogging(`${candidate.foodName} dicatat ke ${activeMealLabel}.`);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal mencatat ulang makanan."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAnalyzeText = async (overrideText?: string) => {
    if (analyzing || saving) return;
    const rawText = overrideText ?? queryText;
    triggerSelectionHaptic();
    setAnalyzing(true);
    setErrorText(null);
    setAnalysis(null);
    setParsedItems([]);
    setPortionMultiplier(1);

    try {
      const resolved = await resolveFoodTextToNutrition({
        rawText,
        apiKey,
      });
      setAnalysis(resolved.analysis);
      setParsedItems(resolved.analysis.items);
      setAnalysisSource(resolved.source);
      triggerSuccessHaptic();
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menghitung komponen makanan."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const updateParsedItemField = (
    index: number,
    field: "calories" | "proteinG" | "carbsG" | "fatG",
    raw: string
  ) => {
    const num = Number(raw);
    const safe = Number.isFinite(num) && num >= 0 ? num : 0;
    setParsedItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: safe } : item
      )
    );
  };

  const removeParsedItemAt = (index: number) => {
    triggerSelectionHaptic();
    setParsedItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const replaceParsedItemAt = (
    index: number,
    replacements: AnalyzedFoodItem[]
  ) => {
    setParsedItems((prev) => replaceAnalyzedItemAt(prev, index, replacements));
  };

  const handleSaveParsedItems = async () => {
    if (parsedItems.length === 0) {
      setErrorText("Tidak ada item makanan yang dipilih untuk disimpan.");
      return;
    }
    setSaving(true);
    setErrorText(null);
    try {
      for (const item of parsedItems) {
        const portionText =
          portionMultiplier === 1
            ? item.portionLabel
            : `${portionMultiplier}x (${item.portionLabel})`;
        await addFoodLog({
          dateKey: selectedDate,
          mealType,
          foodName: item.name,
          portionLabel: portionText,
          calories: Math.round(item.calories * portionMultiplier),
          proteinG: Math.round(item.proteinG * portionMultiplier * 10) / 10,
          carbsG: Math.round(item.carbsG * portionMultiplier * 10) / 10,
          fatG: Math.round(item.fatG * portionMultiplier * 10) / 10,
          source: analysisSource,
          notes: analysis?.notes || undefined,
        });
      }
      finishLogging(
        `${parsedItems.length} item tersimpan ke ${activeMealLabel}.`
      );
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan catatan makanan."
      );
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (preset: CustomQuickFoodItem, factor: number) => {
    triggerSelectionHaptic();
    setSelectedPreset(preset);
    setPresetMultiplier(factor);
    setManualSource("preset");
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

  const historySuggestions = pickQuickFoodHistorySuggestions(
    recentFoods,
    frequentFoods,
    customQuickFoods,
    6
  );

  const handleSaveManual = async () => {
    const cleanName = foodName.trim();
    const calories = parseDecimalInput(caloriesText);
    const proteinG = parseDecimalInput(proteinText || "0");
    const carbsG = parseDecimalInput(carbsText || "0");
    const fatG = parseDecimalInput(fatText || "0");

    if (!cleanName) {
      setErrorText("Nama makanan wajib diisi.");
      return;
    }
    if (!Number.isFinite(calories) || calories <= 0 || calories > 6000) {
      setErrorText("Kalori harus antara 1 hingga 6000 kkal.");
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
      setErrorText("Isi protein, karbohidrat, dan lemak dengan angka 0 atau lebih.");
      return;
    }

    setErrorText(null);
    setSaving(true);
    try {
      const roundedCal = Math.round(calories);
      const cleanPortion = portionLabel.trim() || "1 porsi";
      const cleanProtein = Math.round(proteinG * 10) / 10;
      const cleanCarbs = Math.round(carbsG * 10) / 10;
      const cleanFat = Math.round(fatG * 10) / 10;

      await addFoodLog({
        dateKey: selectedDate,
        mealType,
        foodName: cleanName,
        portionLabel: cleanPortion,
        calories: roundedCal,
        proteinG: cleanProtein,
        carbsG: cleanCarbs,
        fatG: cleanFat,
        source: manualSource,
      });

      if (saveAsQuickPick) {
        await addCustomQuickFood({
          name: cleanName,
          portionLabel: cleanPortion,
          calories: roundedCal,
          proteinG: cleanProtein,
          carbsG: cleanCarbs,
          fatG: cleanFat,
        });
      }

      finishLogging(
        saveAsQuickPick
          ? `${cleanName} (${roundedCal} kkal) tersimpan & masuk Pilihan Cepat.`
          : `${cleanName} (${roundedCal} kkal) tersimpan.`
      );
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan catatan makanan."
      );
    } finally {
      setSaving(false);
    }
  };

  const cardSurfaceStyle = {
    backgroundColor: palette.surface,
    borderColor: palette.border,
  };

  const inputSurfaceStyle = {
    backgroundColor: palette.surfaceElevated,
    borderColor: palette.border,
    color: palette.text,
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      {isTabScreen ? (
        <ScreenHeader
          title="Catat"
          subtitle="Tulis makanan · Pilihan Cepat · Manual"
        />
      ) : (
        <SubScreenHeader
          title="Catat Makanan"
          subtitle={`Tambahkan ke ${activeMealLabel}`}
        />
      )}

      <View style={styles.topModeWrap}>
        <View
          style={[
            styles.modeRow,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          {(
            [
              { value: "smart", label: "Teks" },
              { value: "manual", label: "Manual" },
            ] as const
          ).map((item) => {
            const active = mode === item.value;
            return (
              <Pressable
                key={item.value}
                onPress={() => {
                  triggerSelectionHaptic();
                  setMode(item.value);
                  setErrorText(null);
                }}
                style={[
                  styles.modeTab,
                  active && { backgroundColor: palette.accent },
                ]}
              >
                <ThemedText
                  variant="caption"
                  style={{
                    color: active ? palette.onTint : palette.text,
                    fontWeight: "700",
                  }}
                >
                  {item.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.flexOne}>
        {mode === "smart" ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.container}
          >
            <View style={[styles.card, cardSurfaceStyle]}>
              <View style={styles.rowBetween}>
                <ThemedText variant="headline">Apa yang Anda makan?</ThemedText>
                <Pressable
                  accessibilityLabel="Pindai Foto Makanan"
                  onPress={() => {
                    triggerSelectionHaptic();
                    router.push({
                      pathname: "/food-scanner",
                      params: { meal: mealType },
                    });
                  }}
                  style={({ pressed }) => [
                    styles.cameraShortcutBtn,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <PlatformIcon
                    sf="camera.fill"
                    material="photo-camera"
                    size={15}
                    color={palette.text}
                  />
                  <ThemedText variant="caption" style={{ fontWeight: "700" }}>
                    Foto
                  </ThemedText>
                </Pressable>
              </View>

              <MealSlotSelector value={mealType} onChange={setPickedMeal} compact />

              <TextInput
                value={queryText}
                onChangeText={(text) => {
                  setQueryText(text);
                  if (errorText) setErrorText(null);
                }}
                maxLength={MAX_FOOD_TEXT_LENGTH}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                placeholder="Contoh: 2 telur dadar, nasi putih 1 centong, susu sapi"
                placeholderTextColor={palette.textSubtle}
                style={[styles.input, styles.multilineInput, inputSurfaceStyle]}
              />

              <View style={styles.rowBetween}>
                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setShowExamples((v) => !v);
                  }}
                  style={styles.exampleToggleRow}
                >
                  <PlatformIcon
                    sf={showExamples ? "chevron.up" : "chevron.down"}
                    material={showExamples ? "expand-less" : "expand-more"}
                    size={16}
                    color={palette.textMuted}
                  />
                  <ThemedText variant="caption">
                    {showExamples ? "Tutup contoh" : "Lihat contoh"}
                  </ThemedText>
                </Pressable>
                {queryText.length >= 180 ? (
                  <ThemedText variant="caption" style={styles.tabularNum}>
                    {queryText.length}/{MAX_FOOD_TEXT_LENGTH}
                  </ThemedText>
                ) : null}
              </View>

              {showExamples ? (
                <View style={styles.chipWrap}>
                  {SMART_LOG_EXAMPLES.map((sample) => (
                    <Pressable
                      key={sample}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setQueryText(sample);
                        setErrorText(null);
                        setShowExamples(false);
                      }}
                      style={({ pressed }) => [
                        styles.exampleChip,
                        {
                          backgroundColor: pressed
                            ? palette.surface
                            : palette.surfaceElevated,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <ThemedText variant="caption">{sample}</ThemedText>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              {errorText ? (
                <View
                  style={[
                    styles.errorBanner,
                    {
                      backgroundColor: palette.dangerSoft,
                      borderColor: palette.danger,
                    },
                  ]}
                >
                  <ThemedText variant="subhead" style={{ color: palette.danger }}>
                    {errorText}
                  </ThemedText>
                </View>
              ) : null}

              <Button
                title="Analisis & Hitung Kalori"
                size="lg"
                loading={analyzing}
                onPress={() => void handleAnalyzeText()}
              />
            </View>

            {analyzing ? (
              <View style={[styles.card, styles.centerMini, cardSurfaceStyle]}>
                <ActivityIndicator size="large" color={palette.accent} />
                <ThemedText variant="headline">
                  Menghitung Kalori & Makro...
                </ThemedText>
              </View>
            ) : null}

            {analysis && parsedItems.length > 0 ? (
              <>
                <AiFoodAnalysisView
                  analysis={analysis}
                  items={parsedItems}
                  multiplier={portionMultiplier}
                  onChangeMultiplier={setPortionMultiplier}
                  onUpdateItemField={updateParsedItemField}
                  onUpdateItemWeight={(index, item) =>
                    replaceParsedItemAt(index, [item])
                  }
                  onRemoveItemAt={removeParsedItemAt}
                  onReplaceItemAt={(index, replacements) =>
                    replaceParsedItemAt(index, replacements)
                  }
                  apiKey={apiKey}
                />
                <Button
                  title={`Simpan ${parsedItems.length} Item ke ${activeMealLabel}`}
                  size="lg"
                  loading={saving}
                  onPress={() => void handleSaveParsedItems()}
                />
              </>
            ) : (
              <MyFoodsStrip
                subtitle={`Ketuk 1x untuk langsung catat ke ${activeMealLabel}`}
                onSelectCandidate={(c) => void handleOneTapRelog(c)}
              />
            )}
          </ScrollView>
        ) : null}

        {mode === "manual" ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.container}
          >
            <View style={[styles.card, cardSurfaceStyle]}>
              <View style={styles.rowBetween}>
                <View style={styles.rowIcon}>
                  <PlatformIcon
                    sf="bookmark.fill"
                    material="bookmark"
                    size={18}
                    color={palette.accent}
                  />
                  <ThemedText variant="headline">Pilihan Cepat</ThemedText>
                </View>

                {historySuggestions.length > 0 ? (
                  <Pressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      setShowHistorySuggestions((prev) => !prev);
                    }}
                    style={({ pressed }) => [pressed && styles.pressed]}
                  >
                    <ThemedText
                      variant="caption"
                      style={{ color: palette.accentText, fontWeight: "700" }}
                    >
                      {showHistorySuggestions ? "Tutup Riwayat" : "+ Dari Riwayat"}
                    </ThemedText>
                  </Pressable>
                ) : null}
              </View>

              {customQuickFoods.length === 0 ? (
                <ThemedText variant="caption">
                  Daftar pilihan cepat Anda masih kosong. Isi Detail Asupan di
                  bawah dan aktifkan "Simpan ke Pilihan Cepat" untuk
                  menambahkannya sendiri.
                </ThemedText>
              ) : (
                <View style={styles.chipWrap}>
                  {customQuickFoods.map((preset) => {
                    const active = selectedPreset?.id === preset.id;
                    return (
                      <View
                        key={preset.id}
                        style={[
                          styles.presetChipRow,
                          {
                            backgroundColor: active
                              ? palette.accentSoft
                              : palette.surfaceElevated,
                            borderColor: active
                              ? palette.accent
                              : palette.border,
                          },
                        ]}
                      >
                        <Pressable
                          onPress={() => applyPreset(preset, 1)}
                          style={styles.presetChipBody}
                        >
                          <View style={styles.presetChipInner}>
                            <FoodIconBadge foodName={preset.name} size={28} />
                            <View style={styles.presetChipTextCol}>
                              <ThemedText
                                variant="subhead"
                                style={{
                                  fontWeight: "600",
                                  color: active
                                    ? palette.accentText
                                    : palette.text,
                                }}
                                numberOfLines={1}
                              >
                                {preset.name}
                              </ThemedText>
                              <ThemedText
                                variant="caption"
                                style={
                                  active
                                    ? { color: palette.accentText }
                                    : undefined
                                }
                                numberOfLines={1}
                              >
                                {preset.portionLabel} · {preset.calories} kkal
                              </ThemedText>
                            </View>
                          </View>
                        </Pressable>

                        <Pressable
                          accessibilityLabel={`Hapus ${preset.name} dari pilihan cepat`}
                          hitSlop={6}
                          onPress={() => {
                            triggerSelectionHaptic();
                            if (selectedPreset?.id === preset.id) {
                              setSelectedPreset(null);
                            }
                            void removeCustomQuickFood(preset.id);
                          }}
                          style={({ pressed }) => [
                            styles.presetDeleteBtn,
                            pressed && styles.pressed,
                          ]}
                        >
                          <PlatformIcon
                            sf="xmark"
                            material="close"
                            size={14}
                            color={palette.textMuted}
                          />
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}

              {showHistorySuggestions && historySuggestions.length > 0 ? (
                <View
                  style={[
                    styles.historySuggestBox,
                    { borderTopColor: palette.separator },
                  ]}
                >
                  <ThemedText variant="caption" style={{ fontWeight: "600" }}>
                    Tambahkan dari riwayat makan Anda:
                  </ThemedText>
                  <View style={styles.chipWrap}>
                    {historySuggestions.map((cand) => (
                      <Pressable
                        key={`${cand.foodName}-${cand.portionLabel}`}
                        onPress={() => {
                          triggerSelectionHaptic();
                          void addCustomQuickFood({
                            name: cand.foodName,
                            portionLabel: cand.portionLabel,
                            calories: cand.calories,
                            proteinG: cand.proteinG,
                            carbsG: cand.carbsG,
                            fatG: cand.fatG,
                          });
                          showToast(
                            `${cand.foodName} ditambahkan ke Pilihan Cepat.`
                          );
                        }}
                        style={({ pressed }) => [
                          styles.historySuggestChip,
                          {
                            backgroundColor: palette.surfaceElevated,
                            borderColor: palette.border,
                          },
                          pressed && styles.pressed,
                        ]}
                      >
                        <FoodIconBadge foodName={cand.foodName} size={20} />
                        <ThemedText variant="caption" style={{ fontWeight: "600" }}>
                          {cand.foodName} ({cand.calories} kkal)
                        </ThemedText>
                        <PlatformIcon
                          sf="plus"
                          material="add"
                          size={13}
                          color={palette.accentText}
                        />
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {selectedPreset ? (
                <View style={styles.chipWrap}>
                  <ThemedText variant="caption">Porsi:</ThemedText>
                  {MULTIPLIERS.map((factor) => {
                    const active = presetMultiplier === factor;
                    return (
                      <Pressable
                        key={factor}
                        onPress={() => applyPreset(selectedPreset, factor)}
                        style={[
                          styles.scaleBtn,
                          {
                            backgroundColor: active
                              ? palette.accent
                              : palette.surfaceElevated,
                            borderColor: active
                              ? palette.accent
                              : palette.border,
                          },
                        ]}
                      >
                        <ThemedText
                          variant="caption"
                          style={{
                            color: active ? palette.onTint : palette.text,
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

            <View style={[styles.card, cardSurfaceStyle]}>
              <ThemedText variant="headline">Detail Asupan</ThemedText>
              <MealSlotSelector value={mealType} onChange={setPickedMeal} compact />

              <View style={styles.field}>
                <ThemedText variant="caption">Nama Makanan</ThemedText>
                <View style={styles.foodNameInputRow}>
                  <FoodIconBadge
                    foodName={foodName.trim() || "Makanan"}
                    size={38}
                  />
                  <TextInput
                    value={foodName}
                    onChangeText={(text) => {
                      setFoodName(text);
                      setManualSource("manual");
                    }}
                    placeholder="Misal: Nasi Ayam Bakar"
                    placeholderTextColor={palette.textSubtle}
                    style={[styles.input, styles.flexOne, inputSurfaceStyle]}
                  />
                </View>
              </View>

              <View style={styles.twoCol}>
                <View style={[styles.field, styles.flexOne]}>
                  <ThemedText variant="caption">Porsi</ThemedText>
                  <TextInput
                    value={portionLabel}
                    onChangeText={setPortionLabel}
                    placeholder="1 piring"
                    placeholderTextColor={palette.textSubtle}
                    style={[styles.input, inputSurfaceStyle]}
                  />
                </View>
                <View style={[styles.field, styles.flexOne]}>
                  <ThemedText variant="caption">Kalori (kkal)</ThemedText>
                  <TextInput
                    value={caloriesText}
                    onChangeText={setCaloriesText}
                    keyboardType="numeric"
                    placeholder="450"
                    placeholderTextColor={palette.textSubtle}
                    style={[styles.input, inputSurfaceStyle]}
                  />
                </View>
              </View>

              <View style={styles.twoCol}>
                <View style={[styles.field, styles.flexOne]}>
                  <ThemedText variant="caption">Protein (g)</ThemedText>
                  <TextInput
                    value={proteinText}
                    onChangeText={setProteinText}
                    keyboardType="decimal-pad"
                    placeholderTextColor={palette.textSubtle}
                    style={[styles.input, inputSurfaceStyle]}
                  />
                </View>
                <View style={[styles.field, styles.flexOne]}>
                  <ThemedText variant="caption">Karbo (g)</ThemedText>
                  <TextInput
                    value={carbsText}
                    onChangeText={setCarbsText}
                    keyboardType="decimal-pad"
                    placeholderTextColor={palette.textSubtle}
                    style={[styles.input, inputSurfaceStyle]}
                  />
                </View>
                <View style={[styles.field, styles.flexOne]}>
                  <ThemedText variant="caption">Lemak (g)</ThemedText>
                  <TextInput
                    value={fatText}
                    onChangeText={setFatText}
                    keyboardType="decimal-pad"
                    placeholderTextColor={palette.textSubtle}
                    style={[styles.input, inputSurfaceStyle]}
                  />
                </View>
              </View>
              {errorText ? (
                <View
                  style={[
                    styles.errorBanner,
                    {
                      backgroundColor: palette.dangerSoft,
                      borderColor: palette.danger,
                    },
                  ]}
                >
                  <ThemedText variant="subhead" style={{ color: palette.danger }}>
                    {errorText}
                  </ThemedText>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: saveAsQuickPick }}
                onPress={() => {
                  triggerSelectionHaptic();
                  setSaveAsQuickPick((prev) => !prev);
                }}
                style={({ pressed }) => [
                  styles.quickSaveToggle,
                  {
                    backgroundColor: saveAsQuickPick
                      ? palette.accentSoft
                      : palette.surfaceElevated,
                    borderColor: saveAsQuickPick
                      ? palette.accent
                      : palette.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <PlatformIcon
                  sf={saveAsQuickPick ? "checkmark.circle.fill" : "circle"}
                  material={
                    saveAsQuickPick ? "check-circle" : "radio-button-unchecked"
                  }
                  size={18}
                  color={saveAsQuickPick ? palette.accent : palette.textMuted}
                />
                <ThemedText
                  variant="subhead"
                  style={{
                    color: saveAsQuickPick ? palette.accentText : palette.text,
                    fontWeight: "600",
                  }}
                >
                  Simpan juga ke Pilihan Cepat
                </ThemedText>
              </Pressable>

              <Button
                title={`Simpan ke ${activeMealLabel}`}
                size="lg"
                loading={saving}
                onPress={() => void handleSaveManual()}
              />
            </View>
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  container: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs + 2,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  topModeWrap: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm + 2,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  cameraShortcutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm + 2,
    fontSize: 16,
  },
  multilineInput: {
    minHeight: 88,
  },
  exampleToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs + 2,
    alignItems: "center",
  },
  exampleChip: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  centerMini: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    gap: spacing.xs + 2,
  },
  rowIcon: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  presetChipRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    paddingLeft: spacing.sm + 4,
    paddingRight: spacing.xs + 2,
    paddingVertical: spacing.xs + 2,
    gap: spacing.xs + 2,
  },
  presetChipBody: {
    gap: 1,
  },
  presetChipInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  presetChipTextCol: {
    gap: 1,
    maxWidth: 180,
  },
  foodNameInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  presetDeleteBtn: {
    padding: 4,
  },
  historySuggestBox: {
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs + 2,
  },
  historySuggestChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  quickSaveToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm + 2,
  },
  scaleBtn: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  field: {
    gap: spacing.xs,
  },
  twoCol: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  modeRow: {
    flexDirection: "row",
    borderRadius: radius.full,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: radius.full,
    alignItems: "center",
  },
  errorBanner: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.sm + 4,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  pressed: {
    opacity: 0.72,
  },
});
