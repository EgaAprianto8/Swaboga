import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { Button } from "@/components/button";
import { PlatformIcon } from "@/components/platform-icon";
import {
  getTkpiCategories,
  getTkpiCount,
  scaleTkpiNutrients,
  searchTkpiFoods,
  type TkpiFoodItem,
} from "@/data/tkpi";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import {
  type BarcodeLookupResult,
  type BarcodeProduct,
  fetchProductByBarcode,
} from "@/services/open-food-facts";
import { colors, radius, spacing, useBrandColors } from "@/theme";
import type { FoodSource, MealType } from "@/types/nutrition";
import {
  MEAL_OPTIONS,
  QUICK_FOOD_PRESETS,
  type QuickFoodPreset,
} from "@/utils/nutrition";

type InputMode = "tkpi" | "barcode" | "manual";

const GRAM_PRESETS = [50, 100, 150, 200] as const;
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

function parseTabParam(value: string | string[] | undefined): InputMode {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (candidate === "barcode" || candidate === "manual" || candidate === "tkpi") {
    return candidate;
  }
  return "tkpi";
}

export function AddFoodScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ meal?: string; tab?: string }>();
  const brand = useBrandColors();
  const { selectedDate, addFoodLog } = useSwaboga();

  const [mode, setMode] = useState<InputMode>(() => parseTabParam(params.tab));
  const [mealType, setMealType] = useState<MealType>(() =>
    parseMealParam(params.meal)
  );

  // TKPI search state
  const [tkpiQuery, setTkpiQuery] = useState("");
  const [tkpiCategory, setTkpiCategory] = useState("Semua");
  const [selectedTkpi, setSelectedTkpi] = useState<TkpiFoodItem | null>(null);
  const [tkpiGramsText, setTkpiGramsText] = useState("100");

  // Barcode inline lookup state
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeResult, setBarcodeResult] =
    useState<BarcodeLookupResult | null>(null);
  const [barcodeMultiplier, setBarcodeMultiplier] = useState<number>(1);

  // Manual input state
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
  const [presetMultiplier, setPresetMultiplier] = useState<number>(1);

  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const categories = useMemo(() => ["Semua", ...getTkpiCategories()], []);
  const tkpiResults = useMemo(
    () => searchTkpiFoods(tkpiQuery, tkpiCategory, 50),
    [tkpiCategory, tkpiQuery]
  );

  const parsedTkpiGrams = Number(tkpiGramsText);
  const scaledTkpi = useMemo(() => {
    if (!selectedTkpi) {
      return null;
    }
    const grams =
      Number.isFinite(parsedTkpiGrams) && parsedTkpiGrams > 0
        ? parsedTkpiGrams
        : 100;
    return scaleTkpiNutrients(selectedTkpi, grams);
  }, [parsedTkpiGrams, selectedTkpi]);

  const navigateDone = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const handleSaveTkpi = async () => {
    if (!selectedTkpi) {
      return;
    }
    const grams = Number(tkpiGramsText);
    if (!Number.isFinite(grams) || grams <= 0 || grams > 5000) {
      setErrorText("Berat gramasi harus antara 1 hingga 5000 gram.");
      return;
    }
    const scaled = scaleTkpiNutrients(selectedTkpi, grams);

    setErrorText(null);
    setSaving(true);
    try {
      await addFoodLog({
        dateKey: selectedDate,
        mealType,
        foodName: selectedTkpi.name,
        portionLabel: scaled.portionLabel,
        calories: scaled.calories,
        proteinG: scaled.proteinG,
        carbsG: scaled.carbsG,
        fatG: scaled.fatG,
        source: "tkpi",
        notes: `TKPI (${selectedTkpi.id})`,
      });
      navigateDone();
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan makanan TKPI."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLookupBarcode = async () => {
    setErrorText(null);
    setBarcodeLoading(true);
    const res = await fetchProductByBarcode(barcodeInput);
    setBarcodeResult(res);
    setBarcodeMultiplier(1);
    setBarcodeLoading(false);
  };

  const handleSaveBarcodeProduct = async (product: BarcodeProduct) => {
    setErrorText(null);
    setSaving(true);
    try {
      await addFoodLog({
        dateKey: selectedDate,
        mealType,
        foodName: product.name,
        portionLabel:
          barcodeMultiplier === 1
            ? product.portionLabel
            : `${barcodeMultiplier}x (${product.portionLabel})`,
        calories: Math.round(product.calories * barcodeMultiplier),
        proteinG: Math.round(product.proteinG * barcodeMultiplier * 10) / 10,
        carbsG: Math.round(product.carbsG * barcodeMultiplier * 10) / 10,
        fatG: Math.round(product.fatG * barcodeMultiplier * 10) / 10,
        source: "barcode",
        notes: `Barcode: ${product.barcode}`,
      });
      navigateDone();
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan produk barcode."
      );
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (preset: QuickFoodPreset, factor: number) => {
    setSelectedPreset(preset);
    setPresetMultiplier(factor);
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

  const handleSaveManual = async () => {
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
      navigateDone();
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan catatan makanan."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Shared Top Bar: Mode Switcher + Meal Selector */}
      <View style={styles.topHeader}>
        <View style={styles.modeRow}>
          {(
            [
              { value: "tkpi", label: "TKPI Lokal" },
              { value: "barcode", label: "Barcode" },
              { value: "manual", label: "Manual" },
            ] as const
          ).map((item) => {
            const active = mode === item.value;
            return (
              <Pressable
                key={item.value}
                onPress={() => {
                  setMode(item.value);
                  setErrorText(null);
                }}
                style={[
                  styles.modeTab,
                  active && { backgroundColor: brand.accent },
                ]}
              >
                <ThemedText
                  variant="subhead"
                  style={{
                    color: active ? colors.onTint : colors.label,
                    fontWeight: "600",
                  }}
                >
                  {item.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.mealRow}
        >
          {MEAL_OPTIONS.map((opt) => {
            const active = mealType === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setMealType(opt.value)}
                style={[
                  styles.mealChip,
                  active && {
                    backgroundColor: brand.accentSoft,
                    borderColor: brand.accent,
                  },
                ]}
              >
                <ThemedText
                  variant="caption"
                  style={{
                    color: active ? brand.accentText : colors.label,
                    fontWeight: "600",
                  }}
                >
                  {opt.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Mode 1: Offline TKPI Search */}
      {mode === "tkpi" ? (
        <View style={styles.flexOne}>
          {selectedTkpi && scaledTkpi ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.container}
            >
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <ThemedText
                    variant="caption"
                    style={{ color: brand.accentText, fontWeight: "700" }}
                  >
                    {selectedTkpi.category.toUpperCase()} · OFFLINE TKPI
                  </ThemedText>
                  <Pressable onPress={() => setSelectedTkpi(null)}>
                    <ThemedText
                      variant="caption"
                      style={{ color: brand.accentText, fontWeight: "600" }}
                    >
                      Ganti Makanan
                    </ThemedText>
                  </Pressable>
                </View>

                <ThemedText variant="title">{selectedTkpi.name}</ThemedText>
                <ThemedText variant="caption">
                  Nilai dasar per 100 g: {selectedTkpi.kcal} kkal · P{" "}
                  {selectedTkpi.protein}g · K {selectedTkpi.carbs}g · L{" "}
                  {selectedTkpi.fat}g
                </ThemedText>

                <View style={styles.field}>
                  <ThemedText variant="caption">Berat Porsi (gram)</ThemedText>
                  <TextInput
                    value={tkpiGramsText}
                    onChangeText={setTkpiGramsText}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>

                <View style={styles.chipWrap}>
                  {GRAM_PRESETS.map((g) => {
                    const active = Number(tkpiGramsText) === g;
                    return (
                      <Pressable
                        key={g}
                        onPress={() => setTkpiGramsText(String(g))}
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
                          {g} g
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.nutritionGrid}>
                  <MacroBox
                    label="Kalori"
                    value={`${scaledTkpi.calories}`}
                    unit="kkal"
                  />
                  <MacroBox
                    label="Protein"
                    value={`${scaledTkpi.proteinG}`}
                    unit="g"
                  />
                  <MacroBox
                    label="Karbo"
                    value={`${scaledTkpi.carbsG}`}
                    unit="g"
                  />
                  <MacroBox
                    label="Lemak"
                    value={`${scaledTkpi.fatG}`}
                    unit="g"
                  />
                </View>
              </View>

              {errorText ? (
                <View
                  style={[
                    styles.errorBanner,
                    { backgroundColor: brand.dangerSoft },
                  ]}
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
                onPress={() => void handleSaveTkpi()}
              />
            </ScrollView>
          ) : (
            <View style={styles.flexOne}>
              <View style={styles.searchSection}>
                <View style={styles.searchBox}>
                  <PlatformIcon
                    sf="magnifyingglass"
                    material="search"
                    size={20}
                    color={colors.secondaryLabel}
                  />
                  <TextInput
                    value={tkpiQuery}
                    onChangeText={setTkpiQuery}
                    placeholder={`Cari dari ${getTkpiCount()} menu TKPI...`}
                    placeholderTextColor={colors.secondaryLabel}
                    style={styles.searchInput}
                  />
                  {tkpiQuery.length > 0 ? (
                    <Pressable onPress={() => setTkpiQuery("")}>
                      <PlatformIcon
                        sf="xmark.circle.fill"
                        material="cancel"
                        size={18}
                        color={colors.secondaryLabel}
                      />
                    </Pressable>
                  ) : null}
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoryRow}
                >
                  {categories.map((cat) => {
                    const active = tkpiCategory === cat;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => setTkpiCategory(cat)}
                        style={[
                          styles.mealChip,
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
                          {cat}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <FlatList
                data={tkpiResults}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                  <View style={styles.emptyListBox}>
                    <ThemedText variant="headline">
                      Menu Tidak Ditemukan
                    </ThemedText>
                    <ThemedText variant="subhead" style={{ textAlign: "center" }}>
                      Coba kata kunci lain atau gunakan mode Input Manual.
                    </ThemedText>
                    <Button
                      title="Beralih ke Input Manual"
                      variant="secondary"
                      size="sm"
                      onPress={() => {
                        setFoodName(tkpiQuery);
                        setMode("manual");
                      }}
                    />
                  </View>
                }
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => {
                      setSelectedTkpi(item);
                      setTkpiGramsText("100");
                      setErrorText(null);
                    }}
                    style={({ pressed }) => [
                      styles.tkpiRow,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.tkpiInfo}>
                      <ThemedText variant="body" style={{ fontWeight: "500" }}>
                        {item.name}
                      </ThemedText>
                      <ThemedText variant="caption">
                        {item.category} · P {item.protein}g · K {item.carbs}g · L{" "}
                        {item.fat}g / 100g
                      </ThemedText>
                    </View>
                    <View style={styles.tkpiRight}>
                      <ThemedText
                        variant="subhead"
                        style={{ color: brand.accentText, fontWeight: "700" }}
                      >
                        {item.kcal} kkal
                      </ThemedText>
                      <ThemedText variant="caption">per 100g</ThemedText>
                    </View>
                  </Pressable>
                )}
              />
            </View>
          )}
        </View>
      ) : null}

      {/* Mode 2: Barcode Scanner & Open Food Facts */}
      {mode === "barcode" ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.container}
        >
          <View style={[styles.card, { backgroundColor: brand.accentSoft }]}>
            <ThemedText variant="headline" style={{ color: brand.accentText }}>
              Scan Kemasan Makanan
            </ThemedText>
            <ThemedText variant="subhead" style={{ color: brand.accentText }}>
              Gunakan kamera HP untuk memindai barcode produk dan menarik data
              gizinya otomatis dari Open Food Facts.
            </ThemedText>
            <Button
              title="Buka Kamera Scan Barcode"
              onPress={() =>
                router.push({
                  pathname: "/barcode-scanner",
                  params: { meal: mealType },
                })
              }
            />
          </View>

          <View style={styles.card}>
            <ThemedText variant="headline">Atau Ketik Nomor Barcode</ThemedText>
            <ThemedText variant="caption">
              Cocok untuk pengujian di browser laptop (contoh produk lokal:
              8998866200578).
            </ThemedText>
            <View style={styles.barcodeRow}>
              <TextInput
                value={barcodeInput}
                onChangeText={setBarcodeInput}
                keyboardType="numeric"
                placeholder="Masukkan 8–14 digit barcode"
                placeholderTextColor={colors.secondaryLabel}
                style={[styles.input, styles.flexOne]}
              />
              <Button
                title="Cari"
                loading={barcodeLoading}
                onPress={() => void handleLookupBarcode()}
              />
            </View>

            {barcodeLoading ? (
              <View style={styles.centerMini}>
                <ActivityIndicator color={brand.accent} />
                <ThemedText variant="caption">
                  Menghubungi Open Food Facts...
                </ThemedText>
              </View>
            ) : null}

            {barcodeResult?.status === "found" ? (
              <View style={styles.foundBox}>
                <ThemedText
                  variant="caption"
                  style={{ color: brand.accentText, fontWeight: "700" }}
                >
                  DITEMUKAN · #{barcodeResult.product.barcode}
                </ThemedText>
                <ThemedText variant="headline">
                  {barcodeResult.product.name}
                </ThemedText>
                <ThemedText variant="caption">
                  Takaran: {barcodeResult.product.portionLabel}
                </ThemedText>

                <View style={styles.chipWrap}>
                  {MULTIPLIERS.map((factor) => {
                    const active = barcodeMultiplier === factor;
                    return (
                      <Pressable
                        key={factor}
                        onPress={() => setBarcodeMultiplier(factor)}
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

                <View style={styles.nutritionGrid}>
                  <MacroBox
                    label="Kalori"
                    value={`${Math.round(barcodeResult.product.calories * barcodeMultiplier)}`}
                    unit="kkal"
                  />
                  <MacroBox
                    label="Protein"
                    value={`${Math.round(barcodeResult.product.proteinG * barcodeMultiplier * 10) / 10}`}
                    unit="g"
                  />
                  <MacroBox
                    label="Karbo"
                    value={`${Math.round(barcodeResult.product.carbsG * barcodeMultiplier * 10) / 10}`}
                    unit="g"
                  />
                  <MacroBox
                    label="Lemak"
                    value={`${Math.round(barcodeResult.product.fatG * barcodeMultiplier * 10) / 10}`}
                    unit="g"
                  />
                </View>

                <Button
                  title="Simpan Produk Ini"
                  loading={saving}
                  onPress={() =>
                    void handleSaveBarcodeProduct(barcodeResult.product)
                  }
                />
              </View>
            ) : null}

            {barcodeResult?.status === "not_found" ? (
              <View
                style={[
                  styles.errorBanner,
                  { backgroundColor: brand.dangerSoft },
                ]}
              >
                <ThemedText variant="subhead" style={{ color: brand.danger }}>
                  Barcode {barcodeResult.barcode} belum ada di Open Food Facts.
                  Silakan catat lewat tab Manual.
                </ThemedText>
              </View>
            ) : null}

            {barcodeResult?.status === "error" ? (
              <View
                style={[
                  styles.errorBanner,
                  { backgroundColor: brand.dangerSoft },
                ]}
              >
                <ThemedText variant="subhead" style={{ color: brand.danger }}>
                  {barcodeResult.message}
                </ThemedText>
              </View>
            ) : null}
          </View>
        </ScrollView>
      ) : null}

      {/* Mode 3: Manual & Quick Presets */}
      {mode === "manual" ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.container}
        >
          <View style={styles.card}>
            <ThemedText variant="headline">Pilihan Cepat</ThemedText>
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
                  const active = presetMultiplier === factor;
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

            <View style={styles.twoCol}>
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
              style={[
                styles.errorBanner,
                { backgroundColor: brand.dangerSoft },
              ]}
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
            onPress={() => void handleSaveManual()}
          />
        </ScrollView>
      ) : null}
    </View>
  );
}

function MacroBox({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <View style={styles.macroBox}>
      <ThemedText variant="caption">{label}</ThemedText>
      <ThemedText variant="headline">{value}</ThemedText>
      <ThemedText variant="caption">{unit}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.systemBackground,
  },
  flexOne: {
    flex: 1,
  },
  topHeader: {
    backgroundColor: colors.secondarySystemBackground,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm + 4,
    paddingBottom: spacing.sm + 2,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  modeRow: {
    flexDirection: "row",
    backgroundColor: colors.systemBackground,
    borderRadius: radius.md,
    borderCurve: "continuous",
    padding: 3,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.xs + 4,
    borderRadius: radius.sm,
    borderCurve: "continuous",
  },
  mealRow: {
    gap: spacing.xs + 2,
  },
  mealChip: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  searchSection: {
    padding: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.label,
    paddingVertical: spacing.xs + 2,
  },
  categoryRow: {
    gap: spacing.xs + 2,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  tkpiRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.md,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.sm,
  },
  tkpiInfo: {
    flex: 1,
    gap: 2,
  },
  tkpiRight: {
    alignItems: "flex-end",
  },
  emptyListBox: {
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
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
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  nutritionGrid: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  macroBox: {
    flex: 1,
    backgroundColor: colors.systemBackground,
    borderRadius: radius.md,
    borderCurve: "continuous",
    padding: spacing.sm,
    alignItems: "center",
  },
  barcodeRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
  },
  centerMini: {
    alignItems: "center",
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  foundBox: {
    gap: spacing.sm + 2,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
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
  pressed: {
    opacity: 0.7,
  },
});
