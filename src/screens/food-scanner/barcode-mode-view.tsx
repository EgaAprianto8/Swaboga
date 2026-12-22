import {
  type BarcodeScanningResult,
  type BarcodeType,
  CameraView,
  scanFromURLAsync,
  useCameraPermissions,
} from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { CompactMacroIcons } from "@/components/food-visuals";
import { BarcodeProductForm } from "@/components/barcode-product-form";
import { FrostedSurface } from "@/components/frosted-surface";
import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import {
  fetchProductByBarcode,
  isValidBarcode,
  normalizeBarcode,
} from "@/services/open-food-facts";
import { radius, spacing } from "@/theme";
import type { BarcodeProduct, MealType } from "@/types/nutrition";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/utils/haptics";
import { goBackOrHome } from "@/utils/navigation";

const PORTION_MULTIPLIERS = [0.5, 1, 1.5, 2] as const;
const SUPPORTED_BARCODE_TYPES: BarcodeType[] = [
  "ean13",
  "ean8",
  "upc_a",
  "upc_e",
  "code128",
  "code39",
];

interface BarcodeModeViewProps {
  mealType: MealType;
  onChangeMealType?: (next: MealType) => void;
  topHud?: ReactNode;
}

/**
 * Full-height 9:16 portrait barcode camera scanner with floating blurred manual
 * lookup overlay, gallery barcode image detection, and Open Food Facts nutrition card.
 */
export function BarcodeModeView({
  mealType,
  topHud,
}: BarcodeModeViewProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { selectedDate, addFoodLog, getBarcodeProduct, saveBarcodeProduct } =
    useSwaboga();

  const [permission, requestPermission] = useCameraPermissions();
  const didAutoAskRef = useRef(false);
  const [torch, setTorch] = useState(false);
  const [scanLocked, setScanLocked] = useState(false);
  const lastScannedRef = useRef<string | null>(null);

  const [manualBarcode, setManualBarcode] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [foundProduct, setFoundProduct] = useState<BarcodeProduct | null>(null);
  const [notFoundCode, setNotFoundCode] = useState<string | null>(null);
  const [missingName, setMissingName] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [multiplier, setMultiplier] = useState<number>(1);

  useEffect(() => {
    if (
      !didAutoAskRef.current &&
      permission &&
      !permission.granted &&
      permission.canAskAgain
    ) {
      didAutoAskRef.current = true;
      void requestPermission();
    }
  }, [permission, requestPermission]);

  const lookupBarcode = useCallback(async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;

    setLoading(true);
    setScanLocked(true);
    setErrorMessage(null);
    setNotFoundCode(null);
    setFoundProduct(null);
    setMissingName(null);
    setFormOpen(false);

    const barcode = normalizeBarcode(code);
    if (isValidBarcode(barcode)) {
      // A failed local read must not block the online lookup.
      const saved = await getBarcodeProduct(barcode).catch(() => null);
      if (saved) {
        setLoading(false);
        setFoundProduct(saved);
        setMultiplier(1);
        triggerSuccessHaptic();
        return;
      }
    }

    const res = await fetchProductByBarcode(code);
    setLoading(false);

    if (res.status === "found") {
      setFoundProduct(res.product);
      setMultiplier(1);
      triggerSuccessHaptic();
      return;
    }

    if (res.status === "not_found" || res.status === "missing_nutrition") {
      setNotFoundCode(res.barcode);
      setMissingName(res.status === "missing_nutrition" ? res.name : null);
      return;
    }

    setErrorMessage(res.message);
    setScanLocked(false);
  }, [getBarcodeProduct]);

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      const code = result.data?.trim();
      if (!code || scanLocked || loading) return;
      if (lastScannedRef.current === code && (foundProduct || notFoundCode)) {
        return;
      }

      lastScannedRef.current = code;
      setManualBarcode(code);
      void lookupBarcode(code);
    },
    [scanLocked, loading, foundProduct, notFoundCode, lookupBarcode]
  );

  const handlePickBarcodeFromGallery = async () => {
    triggerSelectionHaptic();
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Izin Galeri Diperlukan",
        "Izinkan akses galeri foto untuk memindai gambar barcode."
      );
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.9,
    });

    if (picked.canceled || !picked.assets?.[0]?.uri) {
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const scanned = await scanFromURLAsync(
        picked.assets[0].uri,
        SUPPORTED_BARCODE_TYPES
      );
      const detected = scanned.find((item) => Boolean(item.data?.trim()));
      if (!detected?.data) {
        setLoading(false);
        showToast(
          "Tidak ada barcode terbaca di foto tersebut. Coba foto yang lebih fokus atau ketik manual.",
          "info"
        );
        return;
      }

      const code = detected.data.trim();
      setManualBarcode(code);
      lastScannedRef.current = code;
      await lookupBarcode(code);
    } catch {
      setLoading(false);
      showToast(
        "Gagal memindai barcode dari gambar galeri pada perangkat ini.",
        "error"
      );
    }
  };

  const handleResetScan = () => {
    triggerSelectionHaptic();
    lastScannedRef.current = null;
    setFoundProduct(null);
    setNotFoundCode(null);
    setErrorMessage(null);
    setMissingName(null);
    setFormOpen(false);
    setScanLocked(false);
  };

  const handleSaveForm = async (product: BarcodeProduct) => {
    setSaving(true);
    try {
      await saveBarcodeProduct(product);
      setFoundProduct(product);
      setNotFoundCode(null);
      setMissingName(null);
      setFormOpen(false);
      setMultiplier(1);
      triggerSuccessHaptic();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan produk.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProduct = async () => {
    if (!foundProduct) return;
    setSaving(true);
    try {
      const scaledCalories = Math.round(foundProduct.calories * multiplier);
      const scaledProtein =
        Math.round(foundProduct.proteinG * multiplier * 10) / 10;
      const scaledCarbs =
        Math.round(foundProduct.carbsG * multiplier * 10) / 10;
      const scaledFat = Math.round(foundProduct.fatG * multiplier * 10) / 10;
      const portionText =
        multiplier === 1
          ? foundProduct.portionLabel
          : `${multiplier}x ${foundProduct.portionLabel}`;

      await addFoodLog({
        dateKey: selectedDate,
        mealType,
        foodName: foundProduct.name,
        portionLabel: portionText,
        calories: scaledCalories,
        proteinG: scaledProtein,
        carbsG: scaledCarbs,
        fatG: scaledFat,
        source: "barcode",
        notes: `Barcode: ${foundProduct.barcode}`,
      });

      triggerSuccessHaptic();
      showToast(
        `${foundProduct.name} (+${scaledCalories} kkal) disimpan.`,
        "success"
      );
      goBackOrHome(router);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan produk.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const cardSurfaceStyle = {
    backgroundColor: palette.surface,
    borderColor: palette.border,
  };

  if (foundProduct || notFoundCode || errorMessage) {
    const scaledCalories = foundProduct
      ? Math.round(foundProduct.calories * multiplier)
      : 0;
    const scaledProtein = foundProduct
      ? Math.round(foundProduct.proteinG * multiplier * 10) / 10
      : 0;
    const scaledCarbs = foundProduct
      ? Math.round(foundProduct.carbsG * multiplier * 10) / 10
      : 0;
    const scaledFat = foundProduct
      ? Math.round(foundProduct.fatG * multiplier * 10) / 10
      : 0;

    const formBarcode = foundProduct?.barcode ?? notFoundCode;

    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flexOne}
      >
        {topHud ? <View style={styles.resultHudWrap}>{topHud}</View> : null}
        <ScrollView
          style={styles.flexOne}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.resultContainer,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
        >
        {errorMessage ? (
          <View
            style={[
              styles.noticeCard,
              {
                backgroundColor: palette.dangerSoft,
                borderColor: palette.danger,
              },
            ]}
          >
            <ThemedText variant="subhead" style={{ color: palette.danger }}>
              {errorMessage}
            </ThemedText>
            <Button
              title="Kembali ke Kamera"
              variant="secondary"
              size="sm"
              onPress={handleResetScan}
            />
          </View>
        ) : null}

        {formOpen && formBarcode ? (
          <BarcodeProductForm
            barcode={formBarcode}
            product={foundProduct}
            initialName={missingName}
            saving={saving}
            onCancel={() => setFormOpen(false)}
            onSubmit={(product) => void handleSaveForm(product)}
          />
        ) : null}

        {notFoundCode && !formOpen ? (
          <View style={[styles.card, cardSurfaceStyle]}>
            <ThemedText variant="headline">
              {missingName ?? "Data Gizi Belum Ada"}
            </ThemedText>
            <ThemedText variant="caption">
              Data gizi barcode {notFoundCode} belum tersedia. Isi sekali dari
              label kemasan.
            </ThemedText>
            <View style={styles.actionRow}>
              <Button
                title="Scan Ulang"
                variant="secondary"
                size="sm"
                onPress={handleResetScan}
              />
              <Button
                title="Isi Data Gizi"
                size="sm"
                style={styles.flexOne}
                onPress={() => setFormOpen(true)}
              />
            </View>
          </View>
        ) : null}

        {foundProduct && !formOpen ? (
          <View style={[styles.card, cardSurfaceStyle]}>
            <View style={styles.productHeader}>
              <View style={styles.flexOne}>
                <ThemedText variant="headline">{foundProduct.name}</ThemedText>
                <ThemedText variant="caption">
                  Takaran: {foundProduct.portionLabel} · Kode {foundProduct.barcode}
                </ThemedText>
              </View>
              <View style={styles.calorieBadge}>
                <PlatformIcon
                  sf="flame.fill"
                  material="local-fire-department"
                  size={18}
                  color={palette.streak}
                />
                <ThemedText
                  variant="title"
                  style={[styles.tabularNum, { fontSize: 18 }]}
                >
                  {scaledCalories} kkal
                </ThemedText>
              </View>
            </View>

            <CompactMacroIcons
              proteinG={scaledProtein}
              carbsG={scaledCarbs}
              fatG={scaledFat}
            />

            <Button
              title={
                foundProduct.macrosComplete
                  ? "Ubah Data Gizi"
                  : "Lengkapi Data Makro"
              }
              variant="ghost"
              size="sm"
              disabled={saving}
              onPress={() => setFormOpen(true)}
            />

            <View style={styles.chipRow}>
              <ThemedText variant="caption" style={{ fontWeight: "600" }}>
                Porsi:
              </ThemedText>
              {PORTION_MULTIPLIERS.map((m) => {
                const active = multiplier === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setMultiplier(m);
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
                        fontWeight: "700",
                        color: active ? palette.onTint : palette.text,
                      }}
                    >
                      {m}x
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.actionRow}>
              <Button
                title="Scan Ulang"
                variant="secondary"
                disabled={saving}
                onPress={handleResetScan}
              />
              <Button
                title="Simpan ke Catatan"
                loading={saving}
                onPress={() => void handleSaveProduct()}
                style={styles.flexOne}
              />
            </View>
          </View>
        ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View
      style={[
        styles.cameraStage,
        { marginBottom: Math.max(insets.bottom, spacing.sm) },
      ]}
    >
      {permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: SUPPORTED_BARCODE_TYPES }}
          onBarcodeScanned={scanLocked ? undefined : handleBarcodeScanned}
        />
      ) : (
        <View style={styles.permissionFallback}>
          <PlatformIcon
            sf="barcode.viewfinder"
            material="qr-code-scanner"
            size={42}
            color="#86EFAC"
          />
          <ThemedText
            variant="subhead"
            style={{ color: "#FFFFFF", fontWeight: "700", textAlign: "center" }}
          >
            Aktifkan Kamera untuk Scan Barcode
          </ThemedText>
          <ThemedText
            variant="caption"
            style={{
              color: "rgba(226, 232, 240, 0.82)",
              textAlign: "center",
            }}
          >
            Anda juga tetap dapat memilih gambar dari galeri atau mengetik kode
            di atas.
          </ThemedText>
          {permission ? (
            <Button
              title="Izinkan Kamera"
              size="sm"
              onPress={() => void requestPermission()}
            />
          ) : null}
        </View>
      )}

      {/* Center Reticle Overlay (positioned safely clear of top blurred stack & bottom controls) */}
      {permission?.granted ? (
        <View pointerEvents="none" style={styles.reticleSafeZone}>
          <View style={[styles.reticleBox, { borderColor: palette.accent }]} />
          <FrostedSurface style={styles.reticleStatusPill}>
            {loading ? (
              <View style={styles.rowCenterSmall}>
                <ActivityIndicator size="small" color="#86EFAC" />
                <ThemedText
                  variant="caption"
                  style={{ color: "#FFFFFF", fontWeight: "600" }}
                >
                  Mencari produk...
                </ThemedText>
              </View>
            ) : (
              <ThemedText
                variant="caption"
                style={{ color: "#FFFFFF", fontWeight: "600" }}
              >
                Arahkan ke barcode kemasan (EAN / UPC)
              </ThemedText>
            )}
          </FrostedSurface>
        </View>
      ) : null}

      {/* Top Floating Blurred Stack: Foto AI/Barcode + MealSlot + Manual Lookup */}
      <View style={styles.floatingTopStack}>
        {topHud}
        <FrostedSurface style={styles.floatingManualBox}>
          <ThemedText
            variant="caption"
            style={{ color: "rgba(226, 232, 240, 0.92)", fontWeight: "700" }}
          >
            Cari Kode Barcode Manual
          </ThemedText>
          <View style={styles.inputRow}>
            <TextInput
              value={manualBarcode}
              onChangeText={setManualBarcode}
              keyboardType="number-pad"
              returnKeyType="search"
              placeholder="Contoh: 8998866200578"
              placeholderTextColor="rgba(203, 213, 225, 0.65)"
              onSubmitEditing={() => void lookupBarcode(manualBarcode)}
              style={styles.floatingInput}
            />
            <Button
              title="Cari"
              size="sm"
              loading={loading}
              disabled={loading || !manualBarcode.trim()}
              onPress={() => void lookupBarcode(manualBarcode)}
            />
          </View>
        </FrostedSurface>
      </View>

      {/* Bottom Floating Gallery + Torch Bar */}
      <View style={styles.floatingBottomRow}>
        <Pressable
          accessibilityLabel="Pilih Foto Barcode dari Galeri"
          disabled={loading}
          onPress={() => void handlePickBarcodeFromGallery()}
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
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  cameraStage: {
    flex: 1,
    marginHorizontal: spacing.sm,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: "#050816",
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
  },
  permissionFallback: {
    padding: spacing.xl,
    paddingTop: 200,
    paddingBottom: 70,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  resultHudWrap: {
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
  floatingManualBox: {
    padding: spacing.sm + 2,
    gap: 6,
  },
  floatingInput: {
    flex: 1,
    color: "#FFFFFF",
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderColor: "rgba(255, 255, 255, 0.22)",
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 8,
    fontSize: 15,
  },
  reticleSafeZone: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingTop: 165,
    paddingBottom: 68,
  },
  reticleBox: {
    width: 232,
    height: 128,
    borderWidth: 2,
    borderRadius: radius.md,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  reticleStatusPill: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  rowCenterSmall: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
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
  resultContainer: {
    padding: spacing.md,
    gap: spacing.md,
  },
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm + 2,
  },
  noticeCard: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  inputRow: {
    flexDirection: "row",
    gap: spacing.xs + 2,
    alignItems: "center",
  },
  productHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  calorieBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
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
  actionRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.72,
  },
});
