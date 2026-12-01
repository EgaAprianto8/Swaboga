import { CameraView, useCameraPermissions } from "expo-camera";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import {
  type BarcodeLookupResult,
  type BarcodeProduct,
  fetchProductByBarcode,
} from "@/services/open-food-facts";
import { colors, radius, spacing, useBrandColors } from "@/theme";
import type { MealType } from "@/types/nutrition";
import { MEAL_OPTIONS } from "@/utils/nutrition";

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

export function BarcodeScannerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ meal?: string }>();
  const insets = useSafeAreaInsets();
  const brand = useBrandColors();
  const { selectedDate, addFoodLog } = useSwaboga();
  const [permission, requestPermission] = useCameraPermissions();

  const [mealType, setMealType] = useState<MealType>(() =>
    parseMealParam(params.meal)
  );
  const [manualCode, setManualCode] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupResult, setLookupResult] = useState<BarcodeLookupResult | null>(
    null
  );
  const [multiplier, setMultiplier] = useState<number>(1);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);

  const scanLockRef = useRef(false);

  const lookupBarcode = async (code: string) => {
    setLookingUp(true);
    setSaveError(null);
    const res = await fetchProductByBarcode(code);
    setLookupResult(res);
    setMultiplier(1);
    setLookingUp(false);
  };

  const handleCameraScan = ({ data }: { data: string }) => {
    if (scanLockRef.current || lookingUp || lookupResult) {
      return;
    }
    scanLockRef.current = true;
    setManualCode(data);
    void lookupBarcode(data);
  };

  const resetScanner = () => {
    scanLockRef.current = false;
    setLookupResult(null);
    setSaveError(null);
  };

  const handleSaveProduct = async (product: BarcodeProduct) => {
    setSaving(true);
    setSaveError(null);
    try {
      await addFoodLog({
        dateKey: selectedDate,
        mealType,
        foodName: product.name,
        portionLabel:
          multiplier === 1
            ? product.portionLabel
            : `${multiplier}x (${product.portionLabel})`,
        calories: Math.round(product.calories * multiplier),
        proteinG: Math.round(product.proteinG * multiplier * 10) / 10,
        carbsG: Math.round(product.carbsG * multiplier * 10) / 10,
        fatG: Math.round(product.fatG * multiplier * 10) / 10,
        source: "barcode",
        notes: `Barcode: ${product.barcode}`,
      });
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Gagal menyimpan produk."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Camera viewport */}
      <View style={styles.cameraContainer}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torchOn}
            barcodeScannerSettings={{
              barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128"],
            }}
            onBarcodeScanned={handleCameraScan}
          />
        ) : (
          <View style={styles.permissionBox}>
            <PlatformIcon
              sf="barcode.viewfinder"
              material="qr-code-scanner"
              size={44}
              color={colors.onTint}
            />
            <ThemedText
              variant="headline"
              style={{ color: colors.onTint, textAlign: "center" }}
            >
              Akses Kamera Diperlukan
            </ThemedText>
            <ThemedText
              variant="caption"
              style={{ color: colors.onTint, textAlign: "center", opacity: 0.85 }}
            >
              Izinkan kamera untuk memindai barcode kemasan, atau ketik nomor
              barcode di bawah.
            </ThemedText>
            <Button
              title="Izinkan Kamera"
              onPress={() => void requestPermission()}
            />
          </View>
        )}

        {/* Top overlay controls */}
        <View style={[styles.topControls, { paddingTop: insets.top + spacing.sm }]}>
          <Pressable
            accessibilityLabel="Tutup pemindai"
            onPress={() => router.back()}
            style={({ pressed }) => [styles.overlayBtn, pressed && styles.pressed]}
          >
            <PlatformIcon
              sf="xmark"
              material="close"
              size={22}
              color={colors.onTint}
            />
          </Pressable>

          {permission?.granted ? (
            <Pressable
              accessibilityLabel="Nyalakan atau matikan lampu kilat"
              onPress={() => setTorchOn((v) => !v)}
              style={({ pressed }) => [
                styles.overlayBtn,
                torchOn && { backgroundColor: brand.accent },
                pressed && styles.pressed,
              ]}
            >
              <PlatformIcon
                sf={torchOn ? "bolt.fill" : "bolt.slash"}
                material={torchOn ? "flash-on" : "flash-off"}
                size={22}
                color={colors.onTint}
              />
            </Pressable>
          ) : null}
        </View>

        {permission?.granted && !lookupResult ? (
          <View style={styles.reticleWrap} pointerEvents="none">
            <View style={styles.reticle} />
            <ThemedText variant="caption" style={styles.reticleHint}>
              Arahkan barcode kemasan ke dalam kotak
            </ThemedText>
          </View>
        ) : null}
      </View>

      {/* Bottom sheet area for manual entry or scanned result */}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.bottomSheet}
        contentContainerStyle={[
          styles.bottomContent,
          { paddingBottom: Math.max(insets.bottom, spacing.md) },
        ]}
      >
        {lookingUp ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={brand.accent} />
            <ThemedText variant="subhead">
              Mencari produk di Open Food Facts...
            </ThemedText>
          </View>
        ) : lookupResult?.status === "found" ? (
          <View style={styles.resultBox}>
            <View style={styles.rowBetween}>
              <ThemedText variant="caption" style={{ color: brand.accentText, fontWeight: "700" }}>
                PRODUK DITEMUKAN · #{lookupResult.product.barcode}
              </ThemedText>
              <Pressable onPress={resetScanner}>
                <ThemedText variant="caption" style={{ color: brand.accentText }}>
                  Scan Ulang
                </ThemedText>
              </Pressable>
            </View>

            <ThemedText variant="title">{lookupResult.product.name}</ThemedText>
            <ThemedText variant="caption">
              Takaran dasar: {lookupResult.product.portionLabel}
            </ThemedText>

            <View style={styles.nutritionGrid}>
              <StatBox
                label="Kalori"
                value={`${Math.round(lookupResult.product.calories * multiplier)}`}
                unit="kkal"
              />
              <StatBox
                label="Protein"
                value={`${Math.round(lookupResult.product.proteinG * multiplier * 10) / 10}`}
                unit="g"
              />
              <StatBox
                label="Karbo"
                value={`${Math.round(lookupResult.product.carbsG * multiplier * 10) / 10}`}
                unit="g"
              />
              <StatBox
                label="Lemak"
                value={`${Math.round(lookupResult.product.fatG * multiplier * 10) / 10}`}
                unit="g"
              />
            </View>

            <View style={styles.chipRow}>
              <ThemedText variant="caption">Porsi:</ThemedText>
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

            {saveError ? (
              <ThemedText variant="caption" style={{ color: brand.danger }}>
                {saveError}
              </ThemedText>
            ) : null}

            <Button
              title="Simpan ke Catatan Harian"
              loading={saving}
              onPress={() => void handleSaveProduct(lookupResult.product)}
            />
          </View>
        ) : (
          <View style={styles.manualBox}>
            {lookupResult?.status === "not_found" ? (
              <View
                style={[
                  styles.alertCard,
                  { backgroundColor: brand.dangerSoft },
                ]}
              >
                <ThemedText variant="subhead" style={{ color: brand.danger }}>
                  Barcode {lookupResult.barcode} belum terdaftar di Open Food
                  Facts.
                </ThemedText>
                <View style={styles.alertActions}>
                  <Button
                    title="Scan Ulang"
                    variant="secondary"
                    size="sm"
                    onPress={resetScanner}
                  />
                  <Button
                    title="Input Manual"
                    size="sm"
                    onPress={() =>
                      router.replace({
                        pathname: "/add-food",
                        params: { meal: mealType, tab: "manual" },
                      })
                    }
                  />
                </View>
              </View>
            ) : null}

            {lookupResult?.status === "error" ? (
              <View
                style={[
                  styles.alertCard,
                  { backgroundColor: brand.dangerSoft },
                ]}
              >
                <ThemedText variant="subhead" style={{ color: brand.danger }}>
                  {lookupResult.message}
                </ThemedText>
                <Button
                  title="Coba Scan Lagi"
                  variant="secondary"
                  size="sm"
                  onPress={resetScanner}
                />
              </View>
            ) : null}

            <ThemedText variant="headline">Cari Kode Barcode Manual</ThemedText>
            <View style={styles.inputRow}>
              <TextInput
                value={manualCode}
                onChangeText={setManualCode}
                keyboardType="numeric"
                placeholder="Contoh: 8998866200578"
                placeholderTextColor={colors.secondaryLabel}
                style={[styles.input, styles.flexOne]}
              />
              <Button
                title="Cari"
                onPress={() => void lookupBarcode(manualCode)}
              />
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function StatBox({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <View style={styles.statBox}>
      <ThemedText variant="caption">{label}</ThemedText>
      <ThemedText variant="headline">{value}</ThemedText>
      <ThemedText variant="caption">{unit}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#000000",
  },
  cameraContainer: {
    flex: 1,
    position: "relative",
    justifyContent: "center",
  },
  permissionBox: {
    flex: 1,
    padding: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: "#111827",
  },
  topControls: {
    position: "absolute",
    top: 0,
    left: spacing.md,
    right: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  overlayBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  reticleWrap: {
    alignItems: "center",
    gap: spacing.sm,
  },
  reticle: {
    width: 240,
    height: 130,
    borderWidth: 2,
    borderColor: "#4ADE80",
    borderRadius: radius.md,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  reticleHint: {
    color: "#FFFFFF",
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  bottomSheet: {
    maxHeight: "52%",
    backgroundColor: colors.secondarySystemBackground,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  bottomContent: {
    padding: spacing.md,
    gap: spacing.md,
  },
  centerBox: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  resultBox: {
    gap: spacing.sm + 2,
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
  statBox: {
    flex: 1,
    backgroundColor: colors.systemBackground,
    borderRadius: radius.md,
    borderCurve: "continuous",
    padding: spacing.sm,
    alignItems: "center",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  chip: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  manualBox: {
    gap: spacing.sm,
  },
  alertCard: {
    padding: spacing.sm + 4,
    borderRadius: radius.md,
    borderCurve: "continuous",
    gap: spacing.sm,
  },
  alertActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  inputRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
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
  pressed: {
    opacity: 0.7,
  },
});
