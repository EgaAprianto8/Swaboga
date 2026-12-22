import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { PlatformIcon } from "@/components/platform-icon";
import { ProgressBar } from "@/components/progress-bar";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import { triggerSelectionHaptic } from "@/utils/haptics";

type HydrationInputMode = "add" | "set";

const CONTAINER_PRESETS = [
  { label: "Gelas", ml: 250 },
  { label: "Botol Kecil", ml: 330 },
  { label: "Botol Sedang", ml: 600 },
  { label: "Botol Besar", ml: 1500 },
] as const;

const MULTIPLIERS = [1, 2, 3] as const;

interface HydrationCustomModalProps {
  visible: boolean;
  currentMl: number;
  targetMl: number;
  onClose: () => void;
  onApplyDelta: (deltaMl: number, mode: HydrationInputMode, amountMl: number) => void;
}

/**
 * Compact modal for recording exact custom water volumes (e.g., 600 ml bottles x2 = 1200 ml)
 * either by adding to today's intake or setting an exact daily total.
 */
export function HydrationCustomModal({
  visible,
  currentMl,
  targetMl,
  onClose,
  onApplyDelta,
}: HydrationCustomModalProps) {
  const { isDark, palette } = useAppTheme();

  const [mode, setMode] = useState<HydrationInputMode>("add");
  const [basePresetMl, setBasePresetMl] = useState<number>(600);
  const [multiplier, setMultiplier] = useState<number>(1);
  const [amountText, setAmountText] = useState<string>("600");
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setMode("add");
    setBasePresetMl(600);
    setMultiplier(1);
    setAmountText("600");
    setErrorText(null);
  }, [visible, currentMl]);

  if (!visible) {
    return null;
  }

  const parsedMl = Math.round(Number(amountText.replace(/[^\d]/g, "")));
  const validAmount = Number.isFinite(parsedMl) && parsedMl >= 0 && parsedMl <= 15000;
  const previewTotalMl = !validAmount
    ? currentMl
    : mode === "add"
      ? currentMl + parsedMl
      : parsedMl;
  const previewPct = Math.round((previewTotalMl / Math.max(1, targetMl)) * 100);

  const selectContainer = (ml: number, nextMultiplier = multiplier) => {
    triggerSelectionHaptic();
    setBasePresetMl(ml);
    setMultiplier(nextMultiplier);
    setAmountText(String(ml * nextMultiplier));
    setErrorText(null);
  };

  const selectMultiplier = (factor: number) => {
    triggerSelectionHaptic();
    setMultiplier(factor);
    setAmountText(String(basePresetMl * factor));
    setErrorText(null);
  };

  const handleSubmit = () => {
    const clean = amountText.replace(/[^\d]/g, "").trim();
    if (!clean) {
      setErrorText("Masukkan jumlah air dalam ml terlebih dahulu.");
      return;
    }
    const numeric = Math.round(Number(clean));
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 15000) {
      setErrorText("Masukkan nilai air antara 0 hingga 15.000 ml.");
      return;
    }
    if (mode === "add" && numeric === 0) {
      setErrorText("Jumlah tambahan air minimal 1 ml.");
      return;
    }

    const deltaMl = mode === "add" ? numeric : numeric - currentMl;
    onApplyDelta(deltaMl, mode, numeric);
  };

  const webBackdropBlur =
    Platform.OS === "web"
      ? ({
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
        } as unknown as Record<string, string>)
      : undefined;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.overlayRoot}
      >
        <Pressable
          accessibilityLabel="Tutup input hidrasi"
          onPress={onClose}
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: isDark
                ? "rgba(5, 7, 10, 0.76)"
                : "rgba(17, 24, 39, 0.46)",
            },
            webBackdropBlur,
          ]}
        />

        <View
          accessibilityViewIsModal
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View
              style={[
                styles.dropBadge,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              <PlatformIcon
                sf="drop.fill"
                material="water-drop"
                size={18}
                color={palette.water}
              />
            </View>
            <View style={styles.flexOne}>
              <ThemedText variant="headline">Catat Hidrasi Kustom</ThemedText>
              <ThemedText variant="caption" style={styles.tabularNum}>
                {previewTotalMl} / {targetMl} ml ({previewPct}% target)
              </ThemedText>
            </View>
            <Pressable
              accessibilityLabel="Tutup"
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <PlatformIcon
                sf="xmark"
                material="close"
                size={16}
                color={palette.textMuted}
              />
            </Pressable>
          </View>

          <ProgressBar
            value={previewTotalMl}
            max={targetMl}
            color={palette.water}
            height={6}
          />

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            <View
              style={[
                styles.modeBar,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              {(
                [
                  { key: "add", label: "Tambah (+ ml)" },
                  { key: "set", label: "Atur Total (= ml)" },
                ] as const
              ).map((tab) => {
                const active = mode === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    accessibilityRole="button"
                    onPress={() => {
                      triggerSelectionHaptic();
                      setMode(tab.key);
                      setAmountText(
                        tab.key === "set"
                          ? String(currentMl)
                          : String(basePresetMl * multiplier)
                      );
                      setErrorText(null);
                    }}
                    style={[
                      styles.modePill,
                      active && { backgroundColor: palette.water },
                    ]}
                  >
                    <ThemedText
                      variant="caption"
                      style={{
                        color: active ? "#06131D" : palette.textMuted,
                        fontWeight: active ? "700" : "600",
                      }}
                    >
                      {tab.label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.field}>
              <ThemedText variant="caption">
                {mode === "add"
                  ? "Jumlah yang diminum (ml)"
                  : "Total hidrasi hari ini (ml)"}
              </ThemedText>
              <View
                style={[
                  styles.inputWrap,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.border,
                  },
                ]}
              >
                <TextInput
                  value={amountText}
                  onChangeText={(txt) => {
                    setAmountText(txt.replace(/[^\d]/g, ""));
                    setErrorText(null);
                  }}
                  keyboardType="number-pad"
                  placeholder="Misal: 1200"
                  placeholderTextColor={palette.textSubtle}
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit}
                  style={[
                    styles.textInput,
                    styles.tabularNum,
                    { color: palette.text },
                  ]}
                />
                <ThemedText variant="subhead" style={{ fontWeight: "700" }}>
                  ml
                </ThemedText>
              </View>
            </View>

            <View style={styles.presetBlock}>
              <ThemedText variant="caption">Pilih ukuran wadah:</ThemedText>
              <View style={styles.presetGrid}>
                {CONTAINER_PRESETS.map((preset) => {
                  const selected =
                    basePresetMl === preset.ml &&
                    Number(amountText) === preset.ml * multiplier;
                  return (
                    <Pressable
                      key={preset.ml}
                      accessibilityRole="button"
                      onPress={() => selectContainer(preset.ml, multiplier)}
                      style={({ pressed }) => [
                        styles.presetChip,
                        {
                          backgroundColor: selected
                            ? palette.surfaceElevated
                            : palette.bg,
                          borderColor: selected ? palette.water : palette.border,
                        },
                        pressed && styles.pressed,
                      ]}
                    >
                      <ThemedText
                        variant="caption"
                        style={[
                          styles.tabularNum,
                          {
                            color: selected ? palette.water : palette.text,
                            fontWeight: "700",
                          },
                        ]}
                      >
                        {preset.ml} ml
                      </ThemedText>
                      <ThemedText variant="caption" style={{ fontSize: 10 }}>
                        {preset.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.multiplierRow}>
              <ThemedText variant="caption">Jumlah wadah:</ThemedText>
              {MULTIPLIERS.map((factor) => {
                const active =
                  multiplier === factor &&
                  Number(amountText) === basePresetMl * factor;
                return (
                  <Pressable
                    key={factor}
                    accessibilityRole="button"
                    onPress={() => selectMultiplier(factor)}
                    style={[
                      styles.multChip,
                      {
                        backgroundColor: active
                          ? palette.water
                          : palette.surfaceElevated,
                        borderColor: active ? palette.water : palette.border,
                      },
                    ]}
                  >
                    <ThemedText
                      variant="caption"
                      style={[
                        styles.tabularNum,
                        {
                          color: active ? "#06131D" : palette.text,
                          fontWeight: "700",
                        },
                      ]}
                    >
                      {factor}x ({basePresetMl * factor} ml)
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            {errorText ? (
              <View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: palette.dangerSoft,
                    borderColor: palette.danger,
                  },
                ]}
              >
                <ThemedText variant="caption" style={{ color: palette.danger }}>
                  {errorText}
                </ThemedText>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.actionsRow}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                  borderWidth: 1,
                },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText variant="subhead" style={{ fontWeight: "600" }}>
                Batal
              </ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={handleSubmit}
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: palette.water },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText
                variant="subhead"
                style={{ fontWeight: "700", color: "#06131D" }}
              >
                {mode === "add" ? "Tambahkan" : "Simpan Total"}
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
  },
  card: {
    zIndex: 1,
    width: "100%",
    maxWidth: 390,
    maxHeight: "88%",
    borderRadius: radius.lg + 4,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm + 4,
    shadowColor: "#000000",
    shadowOpacity: 0.28,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  dropBadge: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  flexOne: {
    flex: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    gap: spacing.sm + 2,
  },
  modeBar: {
    flexDirection: "row",
    borderRadius: radius.full,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  modePill: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 7,
    borderRadius: radius.full,
  },
  field: {
    gap: 4,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingHorizontal: spacing.sm + 4,
    minHeight: 46,
    gap: spacing.xs,
  },
  textInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    paddingVertical: 8,
  },
  presetBlock: {
    gap: 6,
  },
  presetGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  presetChip: {
    flexBasis: "48%",
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 3,
    gap: 1,
  },
  multiplierRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  multChip: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  actionsRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  pressed: {
    opacity: 0.78,
  },
});
