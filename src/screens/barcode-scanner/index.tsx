import { CameraView, useCameraPermissions } from "expo-camera";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { MealSlotSelector } from "@/components/meal-slot-selector";
import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import {
  type BarcodeLookupResult,
  type BarcodeProduct,
  fetchProductByBarcode,
} from "@/services/open-food-facts";
import { radius, spacing } from "@/theme";
import type { MealType } from "@/types/nutrition";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/utils/haptics";
import { goBackOrHome } from "@/utils/navigation";
import { parseMealParamOrDefault } from "@/utils/my-foods";

const MULTIPLIERS = [0.5, 1, 1.5, 2] as const;

export function BarcodeScannerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ meal?: string }>();
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { selectedDate, addFoodLog } = useSwaboga();
  const [permission, requestPermission] = useCameraPermissions();

  const [mealType, setMealType] = useState<MealType>(() =>
    parseMealParamOrDefault(params.meal)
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
      triggerSuccessHaptic();
      showToast(`${product.name} tersimpan dari barcode.`);
      goBackOrHome(router);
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
              color="#FFFFFF"
            />
            <ThemedText
              variant="headline"
              style={{ color: "#FFFFFF", textAlign: "center" }}
            >
              Akses Kamera Diperlukan
            </ThemedText>
            <ThemedText
              variant="caption"
              style={{ color: "#FFFFFF", textAlign: "center", opacity: 0.82 }}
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

        <View
          style={[styles.topControls, { paddingTop: insets.top + spacing.sm }]}
        >
          <Pressable
            accessibilityLabel="Kembali"
            hitSlop={8}
            onPress={() => {
              triggerSelectionHaptic();
              goBackOrHome(router);
            }}
            style={({ pressed }) => [styles.overlayBtn, pressed && styles.pressed]}
          >
            <PlatformIcon
              sf="chevron.left"
              material="arrow-back"
              size={22}
              color="#FFFFFF"
            />
          </Pressable>

          {Platform.OS !== "web" && permission?.granted ? (
            <Pressable
              accessibilityLabel="Nyalakan atau matikan lampu kilat"
              onPress={() => {
                triggerSelectionHaptic();
                setTorchOn((v) => !v);
              }}
              style={({ pressed }) => [
                styles.overlayBtn,
                torchOn && { backgroundColor: palette.accent },
                pressed && styles.pressed,
              ]}
            >
              <PlatformIcon
                sf={torchOn ? "bolt.fill" : "bolt.slash"}
                material={torchOn ? "flash-on" : "flash-off"}
                size={22}
                color={torchOn ? palette.onTint : "#FFFFFF"}
              />
            </Pressable>
          ) : null}
        </View>

        {permission?.granted && !lookupResult ? (
          <View style={styles.reticleWrap} pointerEvents="none">
            <View
              style={[styles.reticle, { borderColor: palette.accentBright }]}
            />
            <ThemedText variant="caption" style={styles.reticleHint}>
              Arahkan barcode kemasan ke dalam kotak
            </ThemedText>
          </View>
        ) : null}
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={[
          styles.bottomSheet,
          {
            backgroundColor: palette.surface,
            borderTopColor: palette.border,
          },
        ]}
        contentContainerStyle={[
          styles.bottomContent,
          { paddingBottom: Math.max(insets.bottom, spacing.md) },
        ]}
      >
        {lookingUp ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={palette.accent} />
            <ThemedText variant="subhead">
              Mencari produk di Open Food Facts...
            </ThemedText>
          </View>
        ) : lookupResult?.status === "found" ? (
          <View style={styles.resultBox}>
            <View style={styles.rowBetween}>
              <ThemedText
                variant="caption"
                style={{ color: palette.accentText, fontWeight: "700" }}
              >
                PRODUK DITEMUKAN · #{lookupResult.product.barcode}
              </ThemedText>
              <Pressable onPress={resetScanner}>
                <ThemedText
                  variant="caption"
                  style={{ color: palette.accentText, fontWeight: "600" }}
                >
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
                tint={palette.accentText}
              />
              <StatBox
                label="Protein"
                value={`${Math.round(lookupResult.product.proteinG * multiplier * 10) / 10}`}
                unit="g"
                tint={palette.protein}
              />
              <StatBox
                label="Karbo"
                value={`${Math.round(lookupResult.product.carbsG * multiplier * 10) / 10}`}
                unit="g"
                tint={palette.carbs}
              />
              <StatBox
                label="Lemak"
                value={`${Math.round(lookupResult.product.fatG * multiplier * 10) / 10}`}
                unit="g"
                tint={palette.fat}
              />
            </View>

            <View style={styles.chipRow}>
              <ThemedText variant="caption">Porsi:</ThemedText>
              {MULTIPLIERS.map((factor) => {
                const active = multiplier === factor;
                return (
                  <Pressable
                    key={factor}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setMultiplier(factor);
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

            <MealSlotSelector
              value={mealType}
              onChange={setMealType}
              compact
            />

            {saveError ? (
              <ThemedText variant="caption" style={{ color: palette.danger }}>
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
                  {
                    backgroundColor: palette.dangerSoft,
                    borderColor: palette.danger,
                  },
                ]}
              >
                <ThemedText variant="subhead" style={{ color: palette.danger }}>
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
                  {
                    backgroundColor: palette.dangerSoft,
                    borderColor: palette.danger,
                  },
                ]}
              >
                <ThemedText variant="subhead" style={{ color: palette.danger }}>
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
                placeholderTextColor={palette.textSubtle}
                style={[
                  styles.input,
                  styles.flexOne,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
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
  tint,
}: {
  label: string;
  value: string;
  unit: string;
  tint: string;
}) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        styles.statBox,
        {
          backgroundColor: palette.surfaceElevated,
          borderColor: palette.border,
        },
      ]}
    >
      <ThemedText variant="caption">{label}</ThemedText>
      <ThemedText
        variant="headline"
        style={[styles.tabularNum, { color: tint }]}
      >
        {value}
      </ThemedText>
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
    backgroundColor: "#0B0E14",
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
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: "rgba(0,0,0,0.58)",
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
    borderRadius: radius.md,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  reticleHint: {
    color: "#FFFFFF",
    backgroundColor: "rgba(0,0,0,0.58)",
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  bottomSheet: {
    maxHeight: "52%",
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: 1,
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
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.sm,
    alignItems: "center",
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
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  manualBox: {
    gap: spacing.sm,
  },
  alertCard: {
    padding: spacing.sm + 4,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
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
    borderRadius: radius.sm,
    borderCurve: "continuous",
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm + 2,
    fontSize: 16,
  },
  pressed: {
    opacity: 0.7,
  },
});
