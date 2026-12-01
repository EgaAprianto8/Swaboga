import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { Button } from "@/components/button";
import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import {
  getStoredGeminiApiKey,
  maskApiKey,
  saveStoredGeminiApiKey,
} from "@/services/api-key-storage";
import {
  type AnalyzedFoodItem,
  analyzeFoodPhoto,
  type FoodPhotoAnalysisResult,
} from "@/services/food-photo-analyzer";
import { colors, radius, spacing, useBrandColors } from "@/theme";
import type { MealType } from "@/types/nutrition";
import { MEAL_OPTIONS } from "@/utils/nutrition";

const MULTIPLIERS = [0.5, 1, 1.5, 2] as const;

interface SelectedImageState {
  uri: string;
  base64: string;
  mimeType: string;
}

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

function getConfidenceLabel(confidence: FoodPhotoAnalysisResult["confidence"]): string {
  if (confidence === "high") return "Keyakinan Tinggi";
  if (confidence === "low") return "Keyakinan Rendah";
  return "Keyakinan Sedang";
}

export function FoodScannerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ meal?: string }>();
  const brand = useBrandColors();
  const { selectedDate, addFoodLog } = useSwaboga();

  const [apiKey, setApiKey] = useState<string | null>(null);
  const [keyLoading, setKeyLoading] = useState(true);
  const [keyInput, setKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  const [mealType, setMealType] = useState<MealType>(() =>
    parseMealParam(params.meal)
  );
  const [contextHint, setContextHint] = useState("");
  const [selectedImage, setSelectedImage] = useState<SelectedImageState | null>(
    null
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<FoodPhotoAnalysisResult | null>(
    null
  );
  const [items, setItems] = useState<AnalyzedFoodItem[]>([]);
  const [multiplier, setMultiplier] = useState<number>(1);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        setKeyLoading(true);
        const stored = await getStoredGeminiApiKey();
        if (active) {
          setApiKey(stored);
          setKeyLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const handleSaveInlineKey = async () => {
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setErrorText("Tempelkan Gemini API key terlebih dahulu.");
      return;
    }
    setSavingKey(true);
    setErrorText(null);
    try {
      await saveStoredGeminiApiKey(trimmed);
      setApiKey(trimmed);
      setKeyInput("");
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan API key."
      );
    } finally {
      setSavingKey(false);
    }
  };

  const runAnalysis = async (image: SelectedImageState, hint: string) => {
    if (!apiKey) {
      setErrorText("API key Gemini belum diatur.");
      return;
    }
    setAnalyzing(true);
    setErrorText(null);
    setAnalysis(null);
    setItems([]);
    setMultiplier(1);

    try {
      const result = await analyzeFoodPhoto({
        apiKey,
        base64Image: image.base64,
        mimeType: image.mimeType,
        userContext: hint,
      });
      setAnalysis(result);
      setItems(result.items);
      if (!result.isFood || result.items.length === 0) {
        setErrorText(
          "Foto tidak terdeteksi sebagai makanan yang jelas. Coba foto ulang atau isi catatan manual."
        );
      }
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menganalisis foto."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePickFromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Izin Galeri Diperlukan",
        "Izinkan akses galeri foto untuk memilih gambar makanan."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]) {
      return;
    }

    const asset = result.assets[0];
    if (!asset.base64) {
      setErrorText("Gagal membaca data gambar. Coba pilih foto lain.");
      return;
    }

    const img: SelectedImageState = {
      uri: asset.uri,
      base64: asset.base64,
      mimeType: asset.mimeType || "image/jpeg",
    };
    setSelectedImage(img);
    await runAnalysis(img, contextHint);
  };

  const handleTakePhoto = async () => {
    if (Platform.OS === "web") {
      // On desktop web, file picker provides the smoothest universal image flow.
      await handlePickFromLibrary();
      return;
    }

    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Izin Kamera Diperlukan",
        "Izinkan akses kamera untuk memotret makanan."
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]) {
      return;
    }

    const asset = result.assets[0];
    if (!asset.base64) {
      setErrorText("Gagal membaca hasil foto. Coba ambil foto ulang.");
      return;
    }

    const img: SelectedImageState = {
      uri: asset.uri,
      base64: asset.base64,
      mimeType: asset.mimeType || "image/jpeg",
    };
    setSelectedImage(img);
    await runAnalysis(img, contextHint);
  };

  const removeItemAt = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const updateItemField = (
    index: number,
    field: "calories" | "proteinG" | "carbsG" | "fatG",
    raw: string
  ) => {
    const num = Number(raw);
    const safe = Number.isFinite(num) && num >= 0 ? num : 0;
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: safe } : item
      )
    );
  };

  const totals = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        acc.calories += Math.round(item.calories * multiplier);
        acc.proteinG += item.proteinG * multiplier;
        acc.carbsG += item.carbsG * multiplier;
        acc.fatG += item.fatG * multiplier;
        return acc;
      },
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
    );
  }, [items, multiplier]);

  const handleSaveAll = async () => {
    if (items.length === 0) {
      setErrorText("Tidak ada item makanan yang dipilih untuk disimpan.");
      return;
    }
    setSaving(true);
    setErrorText(null);
    try {
      for (const item of items) {
        const portionText =
          multiplier === 1
            ? item.portionLabel
            : `${multiplier}x (${item.portionLabel})`;
        await addFoodLog({
          dateKey: selectedDate,
          mealType,
          foodName: item.name,
          portionLabel: portionText,
          calories: Math.round(item.calories * multiplier),
          proteinG: Math.round(item.proteinG * multiplier * 10) / 10,
          carbsG: Math.round(item.carbsG * multiplier * 10) / 10,
          fatG: Math.round(item.fatG * multiplier * 10) / 10,
          source: "scan",
          notes: analysis?.notes || undefined,
        });
      }
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan hasil pindaian."
      );
    } finally {
      setSaving(false);
    }
  };

  if (keyLoading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={brand.accent} />
        <ThemedText variant="subhead">Memeriksa konfigurasi...</ThemedText>
      </View>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {/* API Key Gate / Status */}
      {!apiKey ? (
        <View style={styles.card}>
          <ThemedText variant="headline">
            Atur Gemini API Key (Gratis)
          </ThemedText>
          <ThemedText variant="subhead">
            Swaboga menyimpan API key secara lokal dan aman di perangkat Anda
            (tidak dikirim ke server mana pun selain langsung ke Google Gemini).
          </ThemedText>
          <ThemedText variant="caption">
            Dapatkan API key gratis di aistudio.google.com, lalu tempel di sini:
          </ThemedText>
          <TextInput
            value={keyInput}
            onChangeText={setKeyInput}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="AIza..."
            placeholderTextColor={colors.secondaryLabel}
            style={styles.input}
          />
          <Button
            title="Simpan API Key"
            loading={savingKey}
            onPress={() => void handleSaveInlineKey()}
          />
        </View>
      ) : (
        <>
          <View style={styles.statusBanner}>
            <View style={styles.rowIcon}>
              <PlatformIcon
                sf="checkmark.circle.fill"
                material="check-circle"
                size={18}
                color={brand.accent}
              />
              <ThemedText variant="caption">
                API Key aktif ({maskApiKey(apiKey)})
              </ThemedText>
            </View>
            <Pressable onPress={() => router.push("/(tabs)/(profile)")}>
              <ThemedText
                variant="caption"
                style={{ color: brand.accentText, fontWeight: "600" }}
              >
                Kelola
              </ThemedText>
            </Pressable>
          </View>

          {/* Optional context & Capture Buttons */}
          <View style={styles.card}>
            <ThemedText variant="headline">Foto Makanan Anda</ThemedText>
            <View style={styles.field}>
              <ThemedText variant="caption">
                Catatan Konteks Opsional (membantu akurasi)
              </ThemedText>
              <TextInput
                value={contextHint}
                onChangeText={setContextHint}
                placeholder="Misal: pakai kuah santan, nasinya setengah"
                placeholderTextColor={colors.secondaryLabel}
                style={styles.input}
              />
            </View>

            <View style={styles.captureRow}>
              <Button
                title="Ambil Foto"
                onPress={() => void handleTakePhoto()}
                disabled={analyzing}
                style={styles.flexOne}
              />
              <Button
                title="Pilih Galeri"
                variant="secondary"
                onPress={() => void handlePickFromLibrary()}
                disabled={analyzing}
                style={styles.flexOne}
              />
            </View>
          </View>

          {selectedImage ? (
            <View style={styles.card}>
              <Image
                source={{ uri: selectedImage.uri }}
                style={styles.previewImage}
                contentFit="cover"
              />
              {!analyzing ? (
                <Button
                  title="Analisis Ulang dengan Konteks Baru"
                  variant="ghost"
                  size="sm"
                  onPress={() => void runAnalysis(selectedImage, contextHint)}
                />
              ) : null}
            </View>
          ) : null}

          {analyzing ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="large" color={brand.accent} />
              <ThemedText variant="headline">
                Mengidentifikasi Makanan...
              </ThemedText>
              <ThemedText variant="caption">
                Memperkirakan komponen bahan, porsi, kalori, dan makronutrien.
              </ThemedText>
            </View>
          ) : null}

          {analysis && items.length > 0 ? (
            <>
              {/* Summary card */}
              <View
                style={[
                  styles.summaryCard,
                  { backgroundColor: brand.accentSoft },
                ]}
              >
                <View style={styles.rowBetween}>
                  <ThemedText
                    variant="caption"
                    style={{ color: brand.accentText, fontWeight: "700" }}
                  >
                    {getConfidenceLabel(analysis.confidence).toUpperCase()}
                  </ThemedText>
                  <ThemedText
                    variant="headline"
                    style={{ color: brand.accentText }}
                  >
                    {totals.calories} kkal
                  </ThemedText>
                </View>
                <ThemedText variant="title" style={{ color: brand.accentText }}>
                  {analysis.dishTitle}
                </ThemedText>
                <ThemedText variant="subhead" style={{ color: brand.accentText }}>
                  P {Math.round(totals.proteinG * 10) / 10}g · K{" "}
                  {Math.round(totals.carbsG * 10) / 10}g · L{" "}
                  {Math.round(totals.fatG * 10) / 10}g
                </ThemedText>
                {analysis.notes ? (
                  <ThemedText
                    variant="caption"
                    style={{ color: brand.accentText, marginTop: 2 }}
                  >
                    Catatan: {analysis.notes}
                  </ThemedText>
                ) : null}
              </View>

              {/* Portion scale + Meal type */}
              <View style={styles.card}>
                <ThemedText variant="headline">Penyesuaian Cepat</ThemedText>
                <View style={styles.chipRow}>
                  <ThemedText variant="caption">Skala Porsi:</ThemedText>
                  {MULTIPLIERS.map((factor) => {
                    const active = multiplier === factor;
                    return (
                      <Pressable
                        key={factor}
                        onPress={() => setMultiplier(factor)}
                        style={[
                          styles.chip,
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

                <View style={styles.chipRow}>
                  {MEAL_OPTIONS.map((opt) => {
                    const active = mealType === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        onPress={() => setMealType(opt.value)}
                        style={[
                          styles.chip,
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
                </View>
              </View>

              {/* Detected item breakdown */}
              <View style={styles.card}>
                <ThemedText variant="headline">
                  Rincian Komponen ({items.length})
                </ThemedText>
                <ThemedText variant="caption">
                  Anda dapat mengedit angka atau menghapus item yang tidak ikut
                  dimakan.
                </ThemedText>

                {items.map((item, idx) => (
                  <View
                    key={`${item.name}-${idx}`}
                    style={[
                      styles.itemBlock,
                      idx < items.length - 1 && styles.itemDivider,
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <View style={styles.flexOne}>
                        <ThemedText variant="body" style={{ fontWeight: "600" }}>
                          {item.name}
                        </ThemedText>
                        <ThemedText variant="caption">
                          {item.portionLabel} (~{item.estimatedGrams} g)
                        </ThemedText>
                      </View>
                      <Pressable
                        accessibilityLabel={`Hapus ${item.name}`}
                        onPress={() => removeItemAt(idx)}
                        style={styles.deleteBtn}
                      >
                        <PlatformIcon
                          sf="trash"
                          material="delete-outline"
                          size={18}
                          color={colors.secondaryLabel}
                        />
                      </Pressable>
                    </View>

                    <View style={styles.fourCol}>
                      <MiniNumberField
                        label="Kkal"
                        value={item.calories}
                        onChange={(v) => updateItemField(idx, "calories", v)}
                      />
                      <MiniNumberField
                        label="Prot (g)"
                        value={item.proteinG}
                        onChange={(v) => updateItemField(idx, "proteinG", v)}
                      />
                      <MiniNumberField
                        label="Karbo (g)"
                        value={item.carbsG}
                        onChange={(v) => updateItemField(idx, "carbsG", v)}
                      />
                      <MiniNumberField
                        label="Lemak (g)"
                        value={item.fatG}
                        onChange={(v) => updateItemField(idx, "fatG", v)}
                      />
                    </View>
                  </View>
                ))}
              </View>

              <Button
                title={`Simpan ${items.length} Item ke Catatan Harian`}
                size="lg"
                loading={saving}
                onPress={() => void handleSaveAll()}
              />
            </>
          ) : null}
        </>
      )}

      {errorText ? (
        <View
          style={[styles.errorBanner, { backgroundColor: brand.dangerSoft }]}
        >
          <ThemedText variant="subhead" style={{ color: brand.danger }}>
            {errorText}
          </ThemedText>
        </View>
      ) : null}
    </ScrollView>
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
  return (
    <View style={styles.miniField}>
      <ThemedText variant="caption" style={{ fontSize: 11 }}>
        {label}
      </ThemedText>
      <TextInput
        value={String(value)}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        style={styles.miniInput}
      />
    </View>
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
  centerBox: {
    flex: 1,
    backgroundColor: colors.systemBackground,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.secondarySystemBackground,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  rowIcon: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  card: {
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  summaryCard: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.xs,
  },
  loadingCard: {
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.lg,
    alignItems: "center",
    gap: spacing.sm,
  },
  field: {
    gap: spacing.xs,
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
  captureRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  flexOne: {
    flex: 1,
  },
  previewImage: {
    width: "100%",
    height: 210,
    borderRadius: radius.md,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  chip: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  itemBlock: {
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  itemDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  deleteBtn: {
    padding: spacing.xs,
  },
  fourCol: {
    flexDirection: "row",
    gap: spacing.xs + 2,
  },
  miniField: {
    flex: 1,
    gap: 2,
  },
  miniInput: {
    borderWidth: 1,
    borderColor: colors.separator,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs + 4,
    paddingVertical: spacing.xs + 2,
    fontSize: 14,
    color: colors.label,
    backgroundColor: colors.systemBackground,
  },
  errorBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
});
