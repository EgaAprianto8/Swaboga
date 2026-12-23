import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AnalysisReviewFooter,
  AnalysisReviewList,
  AnalyzingNote,
} from "@/components/analysis-review";
import { Button } from "@/components/button";
import {
  ErrorNote,
  IconButton,
  LabeledControl,
  PortionFactorSelector,
  SectionTitle,
  TextLink,
} from "@/components/controls";
import { FoodArt } from "@/components/food-art";
import { Icon } from "@/components/icon";
import { MealSlotSelector } from "@/components/meal-slot-selector";
import { getFoodKey, MyFoodsStrip } from "@/components/my-foods-strip";
import { StickyFooter } from "@/components/sticky-footer";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { Field, ThemedInput } from "@/components/themed-input";
import { ThemedText } from "@/components/themed-text";
import { useAnalysisReview } from "@/hooks/use-analysis-review";
import { useCurrentTime } from "@/hooks/use-current-time";
import { useLogTarget } from "@/hooks/use-log-target";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { getStoredGeminiApiKey } from "@/services/api-key-storage";
import { resolveFoodTextToNutrition } from "@/services/food-text-resolver";
import { radius } from "@/theme";
import type {
  FoodSource,
  MealType,
  QuickFoodCandidate,
} from "@/types/nutrition";
import { MAX_FOOD_TEXT_LENGTH } from "@/utils/ai-guard";
import { scaleLabel } from "@/utils/analyzed-portion";
import { triggerSelectionHaptic, triggerSuccessHaptic } from "@/utils/haptics";
import {
  inferDefaultMealType,
  parseMealParamOrDefault,
} from "@/utils/my-foods";
import { goBackOrHome } from "@/utils/navigation";
import { formatDecimal, formatNumber, parseDecimalInput } from "@/utils/number";
import {
  type CustomQuickFoodItem,
  pickQuickFoodHistorySuggestions,
} from "@/utils/quick-foods";

type InputMode = "text" | "manual";

const MODES: readonly { value: InputMode; label: string }[] = [
  { value: "text", label: "Tulis" },
  { value: "manual", label: "Isi sendiri" },
];
const EXAMPLES = [
  "Nasi putih 1 centong, ayam goreng dan sambal",
  "2 telur dadar, roti putih dan susu sapi",
  "Tempe goreng 2 potong, sayur bayam dan pisang",
] as const;

export function AddFoodScreen({
  isTabScreen = false,
}: {
  isTabScreen?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
  const review = useAnalysisReview();

  const [mode, setMode] = useState<InputMode>(
    params.tab === "manual" ? "manual" : "text"
  );
  // The tab stays mounted all day, so its meal follows the clock until picked.
  const now = useCurrentTime();
  const [pickedMeal, setPickedMeal] = useState<MealType | null>(() =>
    isTabScreen ? null : parseMealParamOrDefault(params.meal)
  );
  const [mealOpen, setMealOpen] = useState(false);
  const mealType = pickedMeal ?? inferDefaultMealType(now);
  const logTarget = useLogTarget(mealType);
  const mealTitle =
    logTarget.charAt(0).toUpperCase() + logTarget.slice(1);

  const [apiKey, setApiKey] = useState<string | null>(null);
  const [queryText, setQueryText] = useState("");
  const [exampleIndex, setExampleIndex] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [selectedFoods, setSelectedFoods] = useState<
    ReadonlyMap<string, QuickFoodCandidate>
  >(new Map());

  const [foodName, setFoodName] = useState("");
  const [portionLabel, setPortionLabel] = useState("1 porsi");
  const [caloriesText, setCaloriesText] = useState("");
  const [proteinText, setProteinText] = useState("");
  const [carbsText, setCarbsText] = useState("");
  const [fatText, setFatText] = useState("");
  const [manualSource, setManualSource] = useState<FoodSource>("manual");
  const [selectedPreset, setSelectedPreset] =
    useState<CustomQuickFoodItem | null>(null);
  const [presetMultiplier, setPresetMultiplier] = useState(1);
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
          // Text still works without a key, using the food data in the app.
        });
      return () => {
        active = false;
      };
    }, [])
  );

  const resetManualForm = () => {
    setFoodName("");
    setPortionLabel("1 porsi");
    setCaloriesText("");
    setProteinText("");
    setCarbsText("");
    setFatText("");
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
      review.clear();
      setSelectedFoods(new Map());
      setPickedMeal(null);
      setMealOpen(false);
      resetManualForm();
      router.replace("/");
    } else {
      goBackOrHome(router);
    }
  };

  const toggleFood = (food: QuickFoodCandidate) => {
    const key = getFoodKey(food);
    setErrorText(null);
    setSelectedFoods((prev) => {
      const next = new Map(prev);
      if (!next.delete(key)) next.set(key, food);
      return next;
    });
  };

  const handleSaveSelectedFoods = async () => {
    const remaining = new Map(selectedFoods);
    const count = remaining.size;
    setErrorText(null);
    setSaving(true);
    try {
      for (const [key, food] of selectedFoods) {
        await relogFood(food, mealType);
        remaining.delete(key);
      }
      finishLogging(`${count} makanan tersimpan ke ${logTarget}.`);
    } catch (err) {
      // Foods that were saved leave the selection, so a retry adds no duplicates.
      setSelectedFoods(remaining);
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan makanan."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAnalyzeText = async () => {
    if (analyzing || saving) return;
    triggerSelectionHaptic();
    setAnalyzing(true);
    setErrorText(null);
    try {
      const resolved = await resolveFoodTextToNutrition({
        rawText: queryText,
        apiKey,
      });
      review.load(resolved.analysis, resolved.source);
      triggerSuccessHaptic();
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Makanan ini belum bisa dihitung."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveReview = async () => {
    setSaving(true);
    setErrorText(null);
    try {
      await review.save(mealType);
      finishLogging(`${review.items.length} makanan tersimpan ke ${logTarget}.`);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan makanan."
      );
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (preset: CustomQuickFoodItem, factor: number) => {
    setSelectedPreset(preset);
    setPresetMultiplier(factor);
    setManualSource("preset");
    setFoodName(preset.name);
    setPortionLabel(scaleLabel(preset.portionLabel, factor));
    setCaloriesText(String(Math.round(preset.calories * factor)));
    setProteinText(formatDecimal(preset.proteinG * factor));
    setCarbsText(formatDecimal(preset.carbsG * factor));
    setFatText(formatDecimal(preset.fatG * factor));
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

      finishLogging(`${cleanName} tersimpan ke ${logTarget}.`);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan catatan makanan."
      );
    } finally {
      setSaving(false);
    }
  };

  if (review.analysis) {
    return (
      <View style={[styles.root, { backgroundColor: palette.surface }]}>
        <SubScreenHeader
          title="Hasil hitung"
          onBackPress={() => {
            setErrorText(null);
            review.clear();
          }}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.review}
        >
          <ThemedText style={{ color: palette.textMuted }}>
            {queryText.trim()}
          </ThemedText>
          <AnalysisReviewList
            review={review}
            apiKey={apiKey}
            mealType={mealType}
            onChangeMealType={setPickedMeal}
          />
          {errorText ? <ErrorNote message={errorText} /> : null}
        </ScrollView>
        <AnalysisReviewFooter
          review={review}
          mealType={mealType}
          saving={saving}
          onSave={() => void handleSaveReview()}
        />
      </View>
    );
  }

  const selectedCalories = [...selectedFoods.values()].reduce(
    (sum, food) => sum + food.calories,
    0
  );

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.titleRow}>
          {isTabScreen ? null : (
            <IconButton
              icon="back"
              label="Kembali"
              iconSize={24}
              onPress={() => goBackOrHome(router)}
              style={styles.back}
            />
          )}
          <ThemedText
            variant="title"
            accessibilityRole="header"
            style={styles.flexOne}
          >
            Makan apa?
          </ThemedText>
          <TextLink
            title={mealTitle}
            accessibilityLabel={`Waktu makan: ${mealTitle}`}
            trailingIcon={mealOpen ? "up" : "down"}
            onPress={() => setMealOpen(!mealOpen)}
          />
        </View>
        {mealOpen ? (
          <MealSlotSelector
            value={mealType}
            onChange={(next) => {
              setPickedMeal(next);
              setMealOpen(false);
            }}
          />
        ) : null}
        <View accessibilityRole="tablist" style={styles.modes}>
          {MODES.map((item) => {
            const active = mode === item.value;
            return (
              <Pressable
                key={item.value}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  triggerSelectionHaptic();
                  setMode(item.value);
                  setErrorText(null);
                }}
                style={[
                  styles.mode,
                  {
                    borderBottomColor: active
                      ? palette.accentText
                      : "transparent",
                  },
                ]}
              >
                <ThemedText
                  style={{
                    fontWeight: "700",
                    color: active ? palette.accentText : palette.textMuted,
                  }}
                >
                  {item.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {mode === "text" ? (
        <>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.container}
          >
            <View style={[styles.writer, { backgroundColor: palette.surface }]}>
              <ThemedInput
                accessibilityLabel="Tulis makanan"
                multiline
                maxLength={MAX_FOOD_TEXT_LENGTH}
                placeholder="Tulis saja, misalnya: nasi 1 centong, telur dadar 2"
                textAlignVertical="top"
                value={queryText}
                onChangeText={(text) => {
                  setQueryText(text);
                  setErrorText(null);
                }}
                style={styles.writerInput}
              />
              {queryText.length >= 180 ? (
                <ThemedText variant="caption" style={styles.counter}>
                  {queryText.length}/{MAX_FOOD_TEXT_LENGTH}
                </ThemedText>
              ) : null}
              {queryText.trim() && !analyzing ? (
                <Button
                  title="Hitung kalori"
                  onPress={() => void handleAnalyzeText()}
                  style={styles.writerButton}
                />
              ) : null}
              <View
                style={[
                  styles.writerActions,
                  { borderTopColor: palette.separator },
                ]}
              >
                <TextLink
                  title="Foto"
                  icon="camera"
                  onPress={() =>
                    router.push({
                      pathname: "/food-scanner",
                      params: { meal: mealType },
                    })
                  }
                  style={styles.writerAction}
                />
                <TextLink
                  title="Barcode"
                  icon="barcode"
                  onPress={() =>
                    router.push({
                      pathname: "/barcode-scanner",
                      params: { meal: mealType },
                    })
                  }
                  style={styles.writerAction}
                />
                <TextLink
                  title="Isi contoh"
                  onPress={() => {
                    setQueryText(EXAMPLES[exampleIndex]);
                    setExampleIndex((exampleIndex + 1) % EXAMPLES.length);
                    setErrorText(null);
                  }}
                  style={styles.writerAction}
                />
              </View>
            </View>
            {errorText ? <ErrorNote message={errorText} /> : null}
            {analyzing ? (
              <AnalyzingNote title="Menghitung kalori" />
            ) : (
              <MyFoodsStrip
                title="Makanan saya"
                selectedKeys={new Set(selectedFoods.keys())}
                onSelectCandidate={toggleFood}
              />
            )}
          </ScrollView>
          {selectedFoods.size > 0 && !analyzing ? (
            <StickyFooter>
              <Button
                title={`Simpan ${selectedFoods.size} makanan`}
                trailing={`${formatNumber(Math.round(selectedCalories))} kkal`}
                loading={saving}
                onPress={() => void handleSaveSelectedFoods()}
              />
            </StickyFooter>
          ) : null}
        </>
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.container}
        >
          <View>
            <SectionTitle
              title="Pilihan cepat"
              right={
                historySuggestions.length > 0 ? (
                  <TextLink
                    title={showHistorySuggestions ? "Tutup" : "Ambil dari riwayat"}
                    onPress={() =>
                      setShowHistorySuggestions(!showHistorySuggestions)
                    }
                  />
                ) : null
              }
            />
            {customQuickFoods.length > 0 ? (
              <View style={styles.presets}>
                {customQuickFoods.map((preset) => (
                  <FoodChip
                    key={preset.id}
                    name={preset.name}
                    calories={preset.calories}
                    selected={selectedPreset?.id === preset.id}
                    onPress={() => applyPreset(preset, 1)}
                  />
                ))}
              </View>
            ) : (
              <ThemedText variant="caption">
                Makanan yang Anda simpan ke pilihan cepat muncul di sini.
              </ThemedText>
            )}
            {selectedPreset ? (
              <TextLink
                title={`Hapus ${selectedPreset.name} dari pilihan cepat`}
                color={palette.danger}
                onPress={() => {
                  void removeCustomQuickFood(selectedPreset.id);
                  setSelectedPreset(null);
                }}
              />
            ) : null}
            {showHistorySuggestions && historySuggestions.length > 0 ? (
              <View style={styles.suggestions}>
                <ThemedText variant="caption">
                  Ketuk untuk menambahkan ke pilihan cepat.
                </ThemedText>
                <View style={styles.presets}>
                  {historySuggestions.map((food) => (
                    <FoodChip
                      key={getFoodKey(food)}
                      name={food.foodName}
                      calories={food.calories}
                      onPress={() => {
                        void addCustomQuickFood({
                          name: food.foodName,
                          portionLabel: food.portionLabel,
                          calories: food.calories,
                          proteinG: food.proteinG,
                          carbsG: food.carbsG,
                          fatG: food.fatG,
                        });
                        showToast(`${food.foodName} masuk ke pilihan cepat.`);
                      }}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </View>

          <View style={styles.form}>
            <View style={styles.fields}>
              <Field
                label="Nama makanan"
                placeholder="Nasi ayam bakar"
                value={foodName}
                onChangeText={(text) => {
                  setFoodName(text);
                  setManualSource("manual");
                }}
              />
            </View>
            <View style={styles.fields}>
              <Field
                label="Porsi"
                placeholder="1 piring"
                value={portionLabel}
                onChangeText={setPortionLabel}
              />
              <Field
                label="Kalori"
                unit="kkal"
                keyboardType="decimal-pad"
                placeholder="450"
                value={caloriesText}
                onChangeText={setCaloriesText}
              />
            </View>
            <View style={styles.fields}>
              <Field
                label="Protein"
                unit="g"
                keyboardType="decimal-pad"
                placeholder="0"
                value={proteinText}
                onChangeText={setProteinText}
              />
              <Field
                label="Karbo"
                unit="g"
                keyboardType="decimal-pad"
                placeholder="0"
                value={carbsText}
                onChangeText={setCarbsText}
              />
              <Field
                label="Lemak"
                unit="g"
                keyboardType="decimal-pad"
                placeholder="0"
                value={fatText}
                onChangeText={setFatText}
              />
            </View>
            {selectedPreset ? (
              <LabeledControl label="Kalikan porsi">
                <PortionFactorSelector
                  value={presetMultiplier}
                  onChange={(factor) => applyPreset(selectedPreset, factor)}
                />
              </LabeledControl>
            ) : null}
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: saveAsQuickPick }}
              onPress={() => {
                triggerSelectionHaptic();
                setSaveAsQuickPick(!saveAsQuickPick);
              }}
              style={styles.checkRow}
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    borderColor: saveAsQuickPick
                      ? palette.accent
                      : palette.inputBorder,
                    backgroundColor: saveAsQuickPick
                      ? palette.accent
                      : palette.surface,
                  },
                ]}
              >
                {saveAsQuickPick ? (
                  <Icon
                    name="check"
                    size={16}
                    strokeWidth={3}
                    color={palette.onTint}
                  />
                ) : null}
              </View>
              <ThemedText>Simpan juga ke pilihan cepat</ThemedText>
            </Pressable>
            {errorText ? <ErrorNote message={errorText} /> : null}
            <Button
              title={`Simpan ke ${logTarget}`}
              loading={saving}
              onPress={() => void handleSaveManual()}
            />
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function FoodChip({
  name,
  calories,
  selected = false,
  onPress,
}: {
  name: string;
  calories: number;
  selected?: boolean;
  onPress: () => void;
}) {
  const { palette } = useAppTheme();
  const color = selected ? palette.onTint : palette.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        triggerSelectionHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? palette.accent : palette.surface,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      <FoodArt foodName={name} size={32} />
      <View style={styles.chipText}>
        <ThemedText
          variant="caption"
          numberOfLines={1}
          style={{ color, fontWeight: "700" }}
        >
          {name}
        </ThemedText>
        <ThemedText style={[styles.chipCalories, { color }]}>
          {formatNumber(Math.round(calories))} kkal
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  review: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 10,
  },
  header: {
    paddingHorizontal: 20,
  },
  titleRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
  },
  back: {
    marginLeft: -10,
    marginRight: 4,
  },
  modes: {
    flexDirection: "row",
    gap: 22,
  },
  mode: {
    minHeight: 44,
    borderBottomWidth: 3,
    justifyContent: "center",
  },
  container: {
    paddingTop: 14,
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 14,
  },
  writer: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  writerInput: {
    minHeight: 88,
    maxHeight: 180,
    paddingTop: 16,
    paddingBottom: 12,
    paddingHorizontal: 18,
    lineHeight: 24,
  },
  counter: {
    paddingRight: 18,
    paddingBottom: 8,
    textAlign: "right",
  },
  writerButton: {
    marginHorizontal: 14,
    marginBottom: 14,
  },
  writerActions: {
    borderTopWidth: 1,
    flexDirection: "row",
  },
  writerAction: {
    flex: 1,
    minHeight: 50,
    justifyContent: "center",
  },
  presets: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  suggestions: {
    marginTop: 12,
    gap: 8,
  },
  chip: {
    minHeight: 58,
    maxWidth: "100%",
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 18,
    borderCurve: "continuous",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  chipText: {
    flexShrink: 1,
  },
  chipCalories: {
    fontSize: 12,
    lineHeight: 16,
  },
  form: {
    gap: 14,
  },
  fields: {
    flexDirection: "row",
    gap: 10,
  },
  checkRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 1.5,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
  },
});
