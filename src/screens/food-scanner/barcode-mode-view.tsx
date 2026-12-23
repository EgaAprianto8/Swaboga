import {
  type BarcodeScanningResult,
  type BarcodeType,
  CameraView,
  scanFromURLAsync,
  useCameraPermissions,
} from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { BarcodeProductForm } from "@/components/barcode-product-form";
import { Button } from "@/components/button";
import { CameraInput } from "@/components/camera-input";
import {
  CameraAction,
  CameraPermissionNote,
  CameraStage,
  type FoodScanMode,
} from "@/components/camera-stage";
import {
  LabeledControl,
  PortionFactorSelector,
  TextLink,
} from "@/components/controls";
import { FoodArt } from "@/components/food-art";
import { MealSlotSelector } from "@/components/meal-slot-selector";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useLogTarget } from "@/hooks/use-log-target";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import {
  fetchProductByBarcode,
  isValidBarcode,
  normalizeBarcode,
} from "@/services/open-food-facts";
import { CAMERA } from "@/theme";
import type { BarcodeProduct, MealType } from "@/types/nutrition";
import { scaleLabel } from "@/utils/analyzed-portion";
import { triggerSuccessHaptic } from "@/utils/haptics";
import { goBackOrHome } from "@/utils/navigation";
import { formatNumber } from "@/utils/number";

const SUPPORTED_BARCODE_TYPES: BarcodeType[] = [
  "ean13",
  "ean8",
  "upc_a",
  "upc_e",
  "code128",
  "code39",
];

/** Barcode camera, and the product or nutrition form that a scan leads to. */
export function BarcodeModeView({
  mealType,
  onChangeMealType,
  onChangeMode,
}: {
  mealType: MealType;
  onChangeMealType: (next: MealType) => void;
  onChangeMode: (next: FoodScanMode) => void;
}) {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { selectedDate, addFoodLog, getBarcodeProduct, saveBarcodeProduct } =
    useSwaboga();
  const logTarget = useLogTarget(mealType);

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

    // The scan stays locked, or the same code would fail again every second.
    setErrorMessage(res.message);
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
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Galeri belum diizinkan",
        "Izinkan akses galeri untuk memilih foto barcode."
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
          "Barcode di foto ini tidak terbaca. Coba foto lain atau ketik nomornya.",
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
        "Foto dari galeri tidak bisa dipindai di HP ini.",
        "error"
      );
    }
  };

  const handleResetScan = () => {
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

  const scaleMacro = (grams: number) =>
    Math.round(grams * multiplier * 10) / 10;

  const handleSaveProduct = async () => {
    if (!foundProduct) return;
    setSaving(true);
    try {
      await addFoodLog({
        dateKey: selectedDate,
        mealType,
        foodName: foundProduct.name,
        portionLabel: scaleLabel(foundProduct.portionLabel, multiplier),
        calories: Math.round(foundProduct.calories * multiplier),
        proteinG: scaleMacro(foundProduct.proteinG),
        carbsG: scaleMacro(foundProduct.carbsG),
        fatG: scaleMacro(foundProduct.fatG),
        source: "barcode",
        notes: `Barcode: ${foundProduct.barcode}`,
      });

      triggerSuccessHaptic();
      showToast(`${foundProduct.name} tersimpan.`);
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

  const formBarcode = notFoundCode ?? (formOpen ? foundProduct?.barcode : null);
  if (formBarcode) {
    return (
      <View style={[styles.flexOne, { backgroundColor: palette.bg }]}>
        <SubScreenHeader
          title={foundProduct ? "Ubah data gizi" : "Isi data gizi"}
          onBackPress={
            foundProduct ? () => setFormOpen(false) : handleResetScan
          }
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === "web" ? undefined : "padding"}
          style={styles.flexOne}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.container}
          >
            {foundProduct ? null : (
              <ThemedText style={{ color: palette.textMuted }}>
                Barcode {formBarcode} belum punya data gizi. Isi sekali dari
                label kemasan, lalu scan berikutnya langsung terisi.
              </ThemedText>
            )}
            <BarcodeProductForm
              barcode={formBarcode}
              product={foundProduct}
              initialName={missingName}
              saving={saving}
              cancelTitle={foundProduct ? "Batal" : "Scan ulang"}
              onCancel={
                foundProduct ? () => setFormOpen(false) : handleResetScan
              }
              onSubmit={(product) => void handleSaveForm(product)}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  if (foundProduct) {
    const macros = [
      { label: "Protein", value: foundProduct.proteinG },
      { label: "Karbo", value: foundProduct.carbsG },
      { label: "Lemak", value: foundProduct.fatG },
    ];
    return (
      <View style={[styles.flexOne, { backgroundColor: palette.bg }]}>
        <SubScreenHeader
          title="Produk ditemukan"
          onBackPress={handleResetScan}
        />
        <ScrollView contentContainerStyle={styles.container}>
          <View style={[styles.picture, { backgroundColor: palette.panel }]}>
            <FoodArt foodName={foundProduct.name} size={130} />
          </View>
          <View>
            <ThemedText variant="title">{foundProduct.name}</ThemedText>
            <ThemedText variant="subhead">
              Per {foundProduct.portionLabel}, kode {foundProduct.barcode}
            </ThemedText>
          </View>
          <View>
            <ThemedText>
              <ThemedText style={styles.calories}>
                {formatNumber(Math.round(foundProduct.calories * multiplier))}
              </ThemedText>{" "}
              kkal
            </ThemedText>
            <View style={styles.macros}>
              {macros.map((macro) => (
                <ThemedText
                  key={macro.label}
                  variant="subhead"
                  style={{ color: palette.text }}
                >
                  {macro.label}{" "}
                  <ThemedText
                    variant="subhead"
                    style={{ color: palette.text, fontWeight: "700" }}
                  >
                    {foundProduct.macrosComplete || macro.value > 0
                      ? `${formatNumber(scaleMacro(macro.value), 1)} g`
                      : "?"}
                  </ThemedText>
                </ThemedText>
              ))}
            </View>
          </View>
          <LabeledControl label="Jumlah sajian">
            <PortionFactorSelector
              value={multiplier}
              onChange={setMultiplier}
            />
          </LabeledControl>
          <LabeledControl label="Waktu makan">
            <MealSlotSelector value={mealType} onChange={onChangeMealType} />
          </LabeledControl>
          <Button
            title={`Simpan ke ${logTarget}`}
            loading={saving}
            onPress={() => void handleSaveProduct()}
          />
          <View style={styles.links}>
            <TextLink
              title="Scan lagi"
              disabled={saving}
              onPress={handleResetScan}
            />
            <TextLink
              title={
                foundProduct.macrosComplete
                  ? "Ubah data gizi"
                  : "Lengkapi data gizi"
              }
              disabled={saving}
              onPress={() => setFormOpen(true)}
            />
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <CameraStage
      mode="barcode"
      onChangeMode={onChangeMode}
      onClose={() => goBackOrHome(router)}
      torch={torch}
      onToggleTorch={() => setTorch(!torch)}
      camera={
        permission?.granted ? (
          <CameraView
            style={styles.flexOne}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: SUPPORTED_BARCODE_TYPES }}
            onBarcodeScanned={scanLocked ? undefined : handleBarcodeScanned}
          />
        ) : null
      }
      overlay={
        errorMessage ? (
          <View style={[styles.notice, { backgroundColor: palette.bg }]}>
            <ThemedText variant="headline">{errorMessage}</ThemedText>
            <Button
              title="Coba lagi"
              size="sm"
              onPress={() => void lookupBarcode(manualBarcode)}
            />
            <Button
              title="Scan produk lain"
              variant="ghost"
              size="sm"
              onPress={handleResetScan}
            />
          </View>
        ) : permission?.granted ? (
          <>
            <View style={styles.frame} />
            <View style={styles.hint}>
              {loading ? (
                <ActivityIndicator size="small" color={CAMERA.highlight} />
              ) : null}
              <ThemedText variant="subhead" style={styles.hintText}>
                {loading ? "Mencari produk" : "Arahkan ke barcode kemasan"}
              </ThemedText>
            </View>
          </>
        ) : (
          <CameraPermissionNote
            permission={permission}
            onRequest={() => void requestPermission()}
          />
        )
      }
    >
      <View style={styles.search}>
        <CameraInput
          accessibilityLabel="Nomor barcode"
          placeholder="Atau ketik nomor barcode"
          keyboardType="number-pad"
          returnKeyType="search"
          value={manualBarcode}
          onChangeText={setManualBarcode}
          onSubmitEditing={() => void lookupBarcode(manualBarcode)}
        />
        <Button
          title="Cari"
          variant="highlight"
          loading={loading}
          disabled={!manualBarcode.trim()}
          onPress={() => void lookupBarcode(manualBarcode)}
        />
      </View>
      <View style={styles.links}>
        <CameraAction
          icon="gallery"
          label="Galeri"
          disabled={loading}
          onPress={() => void handlePickBarcodeFromGallery()}
        />
        <CameraAction
          icon="pen"
          label="Tulis saja"
          onPress={() =>
            router.replace({ pathname: "/add-food", params: { meal: mealType } })
          }
        />
      </View>
    </CameraStage>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  container: {
    paddingTop: 6,
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 16,
  },
  picture: {
    height: 170,
    borderRadius: 26,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  calories: {
    fontSize: 44,
    lineHeight: 54,
    fontWeight: "800",
    letterSpacing: -1.6,
  },
  macros: {
    marginTop: 4,
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 20,
  },
  links: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  notice: {
    width: "100%",
    padding: 18,
    borderRadius: 22,
    borderCurve: "continuous",
    gap: 10,
  },
  frame: {
    width: "72%",
    maxWidth: 280,
    height: 136,
    borderWidth: 4,
    borderColor: CAMERA.highlight,
    borderRadius: 20,
    borderCurve: "continuous",
  },
  hint: {
    minHeight: 40,
    marginTop: 18,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: CAMERA.bg,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  hintText: {
    color: CAMERA.text,
    fontWeight: "600",
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
