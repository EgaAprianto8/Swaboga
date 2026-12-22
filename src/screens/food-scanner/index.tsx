import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BarcodeModeView } from "./barcode-mode-view";
import { AiFoodAnalysisView } from "@/components/ai-analysis-result";
import { Button } from "@/components/button";
import { FrostedSurface } from "@/components/frosted-surface";
import { MealSlotSelector } from "@/components/meal-slot-selector";
import { PlatformIcon } from "@/components/platform-icon";
import { StickyFooter } from "@/components/sticky-footer";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import {
  getStoredGeminiApiKey,
  openGeminiApiKeyPage,
  saveStoredGeminiApiKey,
} from "@/services/api-key-storage";
import {
  type AnalyzedFoodItem,
  analyzeFoodPhoto,
  type FoodPhotoAnalysisResult,
  replaceAnalyzedItemAt,
  stripBase64DataPrefix,
} from "@/services/food-photo-analyzer";
import { radius, spacing } from "@/theme";
import type { MealType } from "@/types/nutrition";
import { MAX_PHOTO_CONTEXT_LENGTH } from "@/utils/ai-guard";
import { getTodayDateKey } from "@/utils/date";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/utils/haptics";
import { parseMealParamOrDefault } from "@/utils/my-foods";
import { goBackOrHome } from "@/utils/navigation";

interface SelectedImageState {
  uri: string;
  base64: string;
  mimeType: string;
}

export type FoodScanMode = "photo" | "barcode";

interface FoodScannerScreenProps {
  initialMode?: FoodScanMode;
}

/**
 * Full-height 9:16 portrait food scanner combining live Foto AI camera (with floating
 * blurred Konteks Sajian overlay & gallery button) and live Barcode scanning.
 */
export function FoodScannerScreen({
  initialMode,
}: FoodScannerScreenProps = {}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    meal?: string;
    mode?: string;
    source?: string;
  }>();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { selectedDate, setSelectedDate, addFoodLog } = useSwaboga();

  const [scanMode, setScanMode] = useState<FoodScanMode>(() =>
    initialMode === "barcode" || params.mode === "barcode" ? "barcode" : "photo"
  );

  useEffect(() => {
    if (initialMode === "barcode" || params.mode === "barcode") {
      setScanMode("barcode");
    }
  }, [initialMode, params.mode]);

  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const didAutoAskRef = useRef(false);
  const [torch, setTorch] = useState(false);

  const [apiKey, setApiKey] = useState<string | null>(null);
  const [keyLoading, setKeyLoading] = useState(true);
  const [keyInput, setKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  const [mealType, setMealType] = useState<MealType>(() =>
    parseMealParamOrDefault(params.meal)
  );
  const [contextHint, setContextHint] = useState("");
  const [selectedImage, setSelectedImage] = useState<SelectedImageState | null>(
    null
  );
  const [capturing, setCapturing] = useState(false);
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

  useEffect(() => {
    if (
      scanMode === "photo" &&
      !selectedImage &&
      !didAutoAskRef.current &&
      permission &&
      !permission.granted &&
      permission.canAskAgain
    ) {
      didAutoAskRef.current = true;
      void requestPermission();
    }
  }, [permission, requestPermission, scanMode, selectedImage]);

  // A widget tap always means "log what I am eating now", even when the app was
  // left open on another day, meal, or scan mode. An unsaved photo is kept.
  const prepareForWidgetTap = useEffectEvent(() => {
    if (selectedImage) return;
    setSelectedDate(getTodayDateKey());
    setMealType(parseMealParamOrDefault(undefined));
    setScanMode("photo");
  });

  const openedFromWidget = params.source === "widget";
  useEffect(() => {
    if (!openedFromWidget) return;
    prepareForWidgetTap();
    // Repeat taps reuse this screen with the same params, so listen for the link too.
    const sub = Linking.addEventListener("url", () => prepareForWidgetTap());
    return () => sub.remove();
  }, [openedFromWidget]);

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
      triggerSuccessHaptic();
      setApiKey(trimmed);
      setKeyInput("");
      showToast("Gemini API key tersimpan.");
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan API key."
      );
    } finally {
      setSavingKey(false);
    }
  };

  const runAnalysis = async (
    image: SelectedImageState,
    hint: string,
    overrideKey?: string
  ) => {
    if (analyzing || saving) {
      return;
    }
    const activeKey = overrideKey ?? apiKey;
    if (!activeKey) {
      setErrorText("Atur Gemini API key untuk menganalisis foto makanan.");
      return;
    }
    setAnalyzing(true);
    setErrorText(null);
    setAnalysis(null);
    setItems([]);
    setMultiplier(1);

    try {
      const result = await analyzeFoodPhoto({
        apiKey: activeKey,
        base64Image: image.base64,
        mimeType: image.mimeType,
        userContext: hint,
        mealType,
      });
      setAnalysis(result);
      setItems(result.items);
      if (!result.isFood || result.items.length === 0) {
        setErrorText(
          "Foto tidak terdeteksi sebagai makanan yang jelas. Coba foto ulang atau isi catatan manual."
        );
      } else {
        triggerSuccessHaptic();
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
    triggerSelectionHaptic();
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
    const rawBase64 = asset.base64 || asset.uri;
    if (!rawBase64) {
      setErrorText("Gagal membaca data gambar. Coba pilih foto lain.");
      return;
    }

    const img: SelectedImageState = {
      uri: asset.uri,
      base64: stripBase64DataPrefix(rawBase64),
      mimeType: asset.mimeType || "image/jpeg",
    };
    setSelectedImage(img);
    if (apiKey) {
      await runAnalysis(img, contextHint);
    } else {
      setErrorText(
        "API Key Gemini belum diatur. Tempel API Key atau buka Google AI Studio untuk menganalisis foto ini."
      );
    }
  };

  const handleCaptureLivePhoto = async () => {
    if (capturing || analyzing) return;
    triggerSelectionHaptic();

    if (permission?.granted && cameraRef.current) {
      setCapturing(true);
      try {
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.7,
          base64: true,
        });
        const rawBase64 = photo.base64 || (photo.uri.startsWith("data:") ? photo.uri : "");
        if (!rawBase64) {
          throw new Error("Kamera belum siap.");
        }
        const img: SelectedImageState = {
          uri: photo.uri,
          base64: stripBase64DataPrefix(rawBase64),
          mimeType: photo.format === "png" ? "image/png" : "image/jpeg",
        };
        setSelectedImage(img);
        if (apiKey) {
          await runAnalysis(img, contextHint);
        } else {
          setErrorText(
            "Foto berhasil diambil! Atur Gemini API Key di bawah untuk menganalisis kalorinya."
          );
        }
        return;
      } catch {
        // Fall through to library picker when live capture is unavailable (e.g. desktop browser without webcam).
      } finally {
        setCapturing(false);
      }
    }

    await handlePickFromLibrary();
  };

  const handleRetake = () => {
    triggerSelectionHaptic();
    setSelectedImage(null);
    setAnalysis(null);
    setItems([]);
    setErrorText(null);
  };

  const removeItemAt = (index: number) => {
    triggerSelectionHaptic();
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const replaceItemAt = (
    index: number,
    replacements: AnalyzedFoodItem[]
  ) => {
    setItems((prev) => replaceAnalyzedItemAt(prev, index, replacements));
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
      triggerSuccessHaptic();
      showToast(`Tersimpan ${items.length} item dari foto.`);
      goBackOrHome(router);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan hasil pindaian."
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

  const handleSwitchMode = (next: FoodScanMode) => {
    if (scanMode === next) return;
    triggerSelectionHaptic();
    setErrorText(null);
    setScanMode(next);
  };

  const topHudControls = (
    <View style={styles.hudStack}>
      <FrostedSurface style={styles.modeBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mode Foto AI"
          onPress={() => handleSwitchMode("photo")}
          style={({ pressed }) => [
            styles.modePill,
            scanMode === "photo" && { backgroundColor: palette.accent },
            pressed && styles.pressed,
          ]}
        >
          <PlatformIcon
            sf="camera.fill"
            material="photo-camera"
            size={16}
            color={scanMode === "photo" ? palette.onTint : "#E2E8F0"}
          />
          <ThemedText
            variant="caption"
            style={{
              fontWeight: "700",
              color: scanMode === "photo" ? palette.onTint : "#FFFFFF",
            }}
          >
            Foto AI
          </ThemedText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mode Barcode"
          onPress={() => handleSwitchMode("barcode")}
          style={({ pressed }) => [
            styles.modePill,
            scanMode === "barcode" && { backgroundColor: palette.accent },
            pressed && styles.pressed,
          ]}
        >
          <PlatformIcon
            sf="barcode.viewfinder"
            material="qr-code-scanner"
            size={16}
            color={scanMode === "barcode" ? palette.onTint : "#E2E8F0"}
          />
          <ThemedText
            variant="caption"
            style={{
              fontWeight: "700",
              color: scanMode === "barcode" ? palette.onTint : "#FFFFFF",
            }}
          >
            Barcode
          </ThemedText>
        </Pressable>
      </FrostedSurface>

      <MealSlotSelector
        value={mealType}
        onChange={setMealType}
        compact
        frosted
      />
    </View>
  );

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      <SubScreenHeader
        title="Pindai Makanan"
        subtitle={
          scanMode === "photo"
            ? "Arahkan kamera langsung ke makanan Anda"
            : "Arahkan kamera ke barcode kemasan"
        }
      />

      {scanMode === "barcode" ? (
        <BarcodeModeView
          mealType={mealType}
          onChangeMealType={setMealType}
          topHud={topHudControls}
        />
      ) : !selectedImage ? (
        <View
          style={[
            styles.cameraStage,
            { marginBottom: Math.max(insets.bottom, spacing.sm) },
          ]}
        >
          {permission?.granted ? (
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torch}
            />
          ) : null}

          {/* Top Floating Blurred Stack: Foto AI/Barcode + MealSlot + Konteks Sajian */}
          <View style={styles.floatingTopStack}>
            {topHudControls}
            <FrostedSurface style={styles.floatingContextCard}>
              <View style={styles.overlayHeaderRow}>
                <View style={styles.rowIcon}>
                  <PlatformIcon
                    sf="sparkles"
                    material="auto-awesome"
                    size={15}
                    color="#FDBA74"
                  />
                  <ThemedText
                    variant="caption"
                    style={{ color: "#FFFFFF", fontWeight: "700" }}
                  >
                    Konteks Sajian
                  </ThemedText>
                </View>
              </View>

              <TextInput
                value={contextHint}
                onChangeText={setContextHint}
                maxLength={MAX_PHOTO_CONTEXT_LENGTH}
                placeholder="Opsional: nasi 200 g, pakai kuah santan..."
                placeholderTextColor="rgba(203, 213, 225, 0.7)"
                style={styles.floatingInput}
              />
            </FrostedSurface>
          </View>

          {/* Center Screen Overlay: Centered API Key Input Card when missing, or Camera Permission Prompt */}
          {!keyLoading && !apiKey ? (
            <View style={styles.centerCardWrap}>
              <FrostedSurface style={styles.centerApiKeyCard}>
                <View style={styles.centerApiKeyHeader}>
                  <PlatformIcon
                    sf="key.fill"
                    material="vpn-key"
                    size={22}
                    color="#FDBA74"
                  />
                  <ThemedText
                    variant="headline"
                    style={{ color: "#FFFFFF", textAlign: "center" }}
                  >
                    Atur API Key Gemini
                  </ThemedText>
                </View>
                <ThemedText
                  variant="caption"
                  style={{
                    color: "rgba(226, 232, 240, 0.90)",
                    textAlign: "center",
                  }}
                >
                  Masukkan Gemini API Key untuk mulai menganalisis foto makanan.
                </ThemedText>

                <Button
                  title="Buka Google AI Studio (Ambil Key) ↗"
                  variant="secondary"
                  size="sm"
                  onPress={() => void openGeminiApiKeyPage()}
                />

                <View style={styles.inlineKeyRow}>
                  <TextInput
                    value={keyInput}
                    onChangeText={setKeyInput}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="Tempel AIza... atau AQ..."
                    placeholderTextColor="rgba(203, 213, 225, 0.65)"
                    style={[styles.floatingInput, styles.flexOne]}
                  />
                  <Button
                    title="Simpan"
                    size="sm"
                    loading={savingKey}
                    onPress={() => void handleSaveInlineKey()}
                  />
                </View>

                {errorText ? (
                  <ThemedText
                    variant="caption"
                    style={{ color: "#FCA5A5", textAlign: "center" }}
                  >
                    {errorText}
                  </ThemedText>
                ) : null}
              </FrostedSurface>
            </View>
          ) : !permission?.granted ? (
            <View style={styles.permissionFallback}>
              <PlatformIcon
                sf="camera.viewfinder"
                material="center-focus-weak"
                size={44}
                color="#86EFAC"
              />
              <ThemedText
                variant="subhead"
                style={{
                  color: "#FFFFFF",
                  fontWeight: "700",
                  textAlign: "center",
                }}
              >
                Aktifkan Kamera Langsung
              </ThemedText>
              <ThemedText
                variant="caption"
                style={{
                  color: "rgba(226, 232, 240, 0.84)",
                  textAlign: "center",
                }}
              >
                Ketuk tombol kamera atau pilih gambar makanan dari galeri di
                bawah.
              </ThemedText>
              {permission ? (
                <Button
                  title="Izinkan Kamera"
                  size="sm"
                  onPress={() => void requestPermission()}
                />
              ) : null}
            </View>
          ) : null}

          {/* Bottom Floating Gallery + Circular Shutter + Torch Controls */}
          <View style={styles.floatingBottomRow}>
            <Pressable
              accessibilityLabel="Pilih Foto dari Galeri"
              disabled={capturing || analyzing}
              onPress={() => void handlePickFromLibrary()}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <FrostedSurface style={styles.floatingActionPill}>
                <PlatformIcon
                  sf="photo.on.rectangle"
                  material="photo-library"
                  size={18}
                  color="#FFFFFF"
                />
                <ThemedText
                  variant="caption"
                  style={{ color: "#FFFFFF", fontWeight: "700" }}
                >
                  Galeri
                </ThemedText>
              </FrostedSurface>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ambil Foto Makanan"
              disabled={capturing || analyzing}
              onPress={() => void handleCaptureLivePhoto()}
              style={({ pressed }) => [
                styles.shutterOuter,
                pressed && styles.shutterPressed,
              ]}
            >
              <View style={styles.shutterInner}>
                {capturing ? (
                  <ActivityIndicator size="small" color="#052E16" />
                ) : (
                  <PlatformIcon
                    sf="camera.fill"
                    material="photo-camera"
                    size={24}
                    color="#052E16"
                  />
                )}
              </View>
            </Pressable>

            <Pressable
              accessibilityLabel="Nyalakan lampu flash"
              onPress={() => {
                triggerSelectionHaptic();
                setTorch((prev) => !prev);
              }}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <FrostedSurface style={styles.floatingCircleBtn}>
                <PlatformIcon
                  sf={torch ? "bolt.fill" : "bolt.slash"}
                  material={torch ? "flash-on" : "flash-off"}
                  size={19}
                  color={torch ? "#FDE047" : "#FFFFFF"}
                />
              </FrostedSurface>
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          <View style={styles.reviewHudWrap}>{topHudControls}</View>
          <ScrollView
            contentInsetAdjustmentBehavior="automatic"
            keyboardShouldPersistTaps="handled"
            style={styles.scroll}
            contentContainerStyle={styles.container}
          >
            <View style={[styles.card, cardSurfaceStyle]}>
              <Image
                source={{ uri: selectedImage.uri }}
                style={styles.previewImage}
                contentFit="cover"
              />
              <TextInput
                value={contextHint}
                onChangeText={setContextHint}
                maxLength={MAX_PHOTO_CONTEXT_LENGTH}
                placeholder="Konteks tambahan: nasi 200 g, pakai santan..."
                placeholderTextColor={palette.textSubtle}
                style={[styles.input, inputSurfaceStyle]}
              />
              {!apiKey ? (
                <View style={styles.reviewKeyBox}>
                  <Button
                    title="Ambil API Key di Google AI Studio ↗"
                    variant="secondary"
                    size="sm"
                    onPress={() => void openGeminiApiKeyPage()}
                  />
                  <View style={styles.inlineKeyRow}>
                    <TextInput
                      value={keyInput}
                      onChangeText={setKeyInput}
                      secureTextEntry
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder="Tempel AIza... lalu Simpan"
                      placeholderTextColor={palette.textSubtle}
                      style={[styles.input, inputSurfaceStyle, styles.flexOne]}
                    />
                    <Button
                      title="Simpan"
                      size="sm"
                      loading={savingKey}
                      onPress={async () => {
                        await handleSaveInlineKey();
                        const stored = await getStoredGeminiApiKey();
                        if (stored) {
                          await runAnalysis(selectedImage, contextHint, stored);
                        }
                      }}
                    />
                  </View>
                </View>
              ) : !analyzing ? (
                <Button
                  title="Analisis Ulang dengan Konteks Baru"
                  variant="ghost"
                  size="sm"
                  onPress={() => void runAnalysis(selectedImage, contextHint)}
                />
              ) : null}
            </View>

            {analyzing ? (
              <View style={[styles.loadingCard, cardSurfaceStyle]}>
                <ActivityIndicator size="large" color={palette.accent} />
                <ThemedText variant="headline">
                  Mengidentifikasi Makanan...
                </ThemedText>
                <ThemedText variant="caption">
                  Memperkirakan komponen bahan, porsi, kalori, dan makronutrien.
                </ThemedText>
              </View>
            ) : null}

            {analysis && items.length > 0 ? (
              <AiFoodAnalysisView
                analysis={analysis}
                items={items}
                multiplier={multiplier}
                onChangeMultiplier={setMultiplier}
                onUpdateItemField={updateItemField}
                onUpdateItemWeight={(index, item) =>
                  replaceItemAt(index, [item])
                }
                onRemoveItemAt={removeItemAt}
                onReplaceItemAt={(index, replacements) =>
                  replaceItemAt(index, replacements)
                }
                apiKey={apiKey}
              />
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
          </ScrollView>

          <StickyFooter>
            {analysis && items.length > 0 ? (
              <View style={styles.captureRow}>
                <Button
                  title="Foto Ulang"
                  variant="secondary"
                  disabled={analyzing || saving}
                  onPress={handleRetake}
                />
                <Button
                  title={`Simpan ${items.length} Item`}
                  loading={saving}
                  onPress={() => void handleSaveAll()}
                  style={styles.flexOne}
                />
              </View>
            ) : (
              <View style={styles.captureRow}>
                <Button
                  title="Kamera Ulang"
                  variant="secondary"
                  size="lg"
                  disabled={analyzing}
                  onPress={handleRetake}
                  style={styles.flexOne}
                />
                <Button
                  title="Pilih Galeri"
                  size="lg"
                  disabled={analyzing}
                  onPress={() => void handlePickFromLibrary()}
                  style={styles.flexOne}
                />
              </View>
            )}
          </StickyFooter>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  hudStack: {
    gap: spacing.xs + 2,
  },
  reviewHudWrap: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  floatingTopStack: {
    position: "absolute",
    top: spacing.sm,
    left: spacing.sm,
    right: spacing.sm,
    gap: spacing.xs + 2,
  },
  floatingContextCard: {
    padding: spacing.sm + 2,
    gap: 6,
  },
  centerCardWrap: {
    width: "100%",
    paddingHorizontal: spacing.md,
    paddingTop: 158,
    paddingBottom: 68,
    alignItems: "center",
    justifyContent: "center",
  },
  centerApiKeyCard: {
    width: "100%",
    maxWidth: 360,
    padding: spacing.md,
    gap: spacing.sm,
  },
  centerApiKeyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs + 2,
  },
  modeBar: {
    flexDirection: "row",
    borderRadius: radius.full,
    padding: 4,
    gap: 4,
  },
  modePill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: spacing.xs + 4,
    borderRadius: radius.full,
  },
  pressed: {
    opacity: 0.72,
  },
  cameraStage: {
    flex: 1,
    marginHorizontal: spacing.sm,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: "#050816",
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  permissionFallback: {
    padding: spacing.xl,
    paddingTop: 175,
    paddingBottom: 68,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  overlayHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  floatingInput: {
    color: "#FFFFFF",
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderColor: "rgba(255, 255, 255, 0.22)",
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 8,
    fontSize: 15,
  },
  inlineKeyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  floatingBottomRow: {
    position: "absolute",
    bottom: spacing.md,
    left: spacing.md,
    right: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  floatingActionPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radius.full,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
  },
  floatingCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  shutterOuter: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    borderWidth: 3.5,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.22)",
  },
  shutterPressed: {
    transform: [{ scale: 0.94 }],
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: "#86EFAC",
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: {
    flex: 1,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  rowIcon: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  reviewKeyBox: {
    gap: spacing.sm,
  },
  loadingCard: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.lg,
    alignItems: "center",
    gap: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.sm,
    borderCurve: "continuous",
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm + 2,
    fontSize: 16,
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
    height: 240,
    borderRadius: radius.md,
  },
  errorBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
  },
});
