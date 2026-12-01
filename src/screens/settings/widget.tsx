import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { SubScreenHeader } from "@/components/sub-screen-header";
import { SwabogaInteractiveWidgetCard } from "@/components/swaboga-widget-preview";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { radius, spacing } from "@/theme";
import { triggerSelectionHaptic } from "@/utils/haptics";
import type {
  SwabogaWidgetSnapshot,
  WidgetCalorieState,
  WidgetDayPhase,
} from "@/widgets/swaboga-daily-widget.types";

type PhasePreviewOption = "auto" | WidgetDayPhase;
type CaloriePreviewOption = "real" | Exclude<WidgetCalorieState, "on_target">;

export function SettingsWidgetScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { widgetSnapshot, syncWidgetNow } = useSwaboga();

  const [phasePreview, setPhasePreview] = useState<PhasePreviewOption>("auto");
  const [caloriePreview, setCaloriePreview] =
    useState<CaloriePreviewOption>("real");

  const previewWidgetSnapshot = useMemo<SwabogaWidgetSnapshot>(() => {
    const dayPhase =
      phasePreview === "auto" ? widgetSnapshot.dayPhase : phasePreview;

    if (caloriePreview === "real") {
      return { ...widgetSnapshot, dayPhase };
    }

    const targetCal = widgetSnapshot.targetCalories;
    if (caloriePreview === "empty") {
      return {
        ...widgetSnapshot,
        dayPhase,
        caloriesConsumed: 0,
        remainingCalories: targetCal,
        excessCalories: 0,
        caloriesProgress: 0,
        calorieState: "empty",
        waterMl: 250,
        waterProgress: Math.min(1, 250 / widgetSnapshot.targetWaterMl),
      };
    }

    if (caloriePreview === "under") {
      const consumed = Math.round(targetCal * 0.55);
      return {
        ...widgetSnapshot,
        dayPhase,
        caloriesConsumed: consumed,
        remainingCalories: Math.max(targetCal - consumed, 0),
        excessCalories: 0,
        caloriesProgress: 0.55,
        calorieState: "under",
        waterMl: Math.round(widgetSnapshot.targetWaterMl * 0.6),
        waterProgress: 0.6,
      };
    }

    const overConsumed = targetCal + 320;
    return {
      ...widgetSnapshot,
      dayPhase,
      caloriesConsumed: overConsumed,
      remainingCalories: 0,
      excessCalories: 320,
      caloriesProgress: 1,
      calorieState: "over",
      waterMl: widgetSnapshot.targetWaterMl,
      waterProgress: 1,
    };
  }, [caloriePreview, phasePreview, widgetSnapshot]);

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      <SubScreenHeader
        title="Widget Layar Utama"
        subtitle="Pratinjau suasana waktu & kondisi kalori"
      />

      <ScrollView
        style={styles.flexOne}
        contentContainerStyle={styles.container}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.rowBetween}>
            <ThemedText variant="headline">Tampilan Widget</ThemedText>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                const synced = syncWidgetNow();
                showToast(
                  synced ? "Widget diperbarui." : "Pratinjau widget disegarkan.",
                  "info"
                );
              }}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <ThemedText
                variant="caption"
                style={{ color: palette.accentText, fontWeight: "700" }}
              >
                Segarkan
              </ThemedText>
            </Pressable>
          </View>

          <SwabogaInteractiveWidgetCard
            snapshot={previewWidgetSnapshot}
            onPress={() => {
              triggerSelectionHaptic();
              router.push("/log-meal");
            }}
          />

          <View style={styles.controlsGroup}>
            <View style={styles.chipWrap}>
              {(
                [
                  { value: "auto", label: "Otomatis" },
                  { value: "pagi", label: "Pagi" },
                  { value: "siang", label: "Siang" },
                  { value: "malam", label: "Malam" },
                ] as const
              ).map((opt) => {
                const active = phasePreview === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setPhasePreview(opt.value);
                    }}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active
                          ? palette.text
                          : palette.surfaceElevated,
                        borderColor: active ? palette.text : palette.border,
                      },
                    ]}
                  >
                    <ThemedText
                      variant="caption"
                      style={{
                        color: active ? palette.bg : palette.textMuted,
                        fontWeight: "600",
                      }}
                    >
                      {opt.label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.chipWrap}>
              {(
                [
                  { value: "real", label: "Data Asli" },
                  { value: "empty", label: "Belum Catat" },
                  { value: "under", label: "Kurang" },
                  { value: "over", label: "Berlebih" },
                ] as const
              ).map((opt) => {
                const active = caloriePreview === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setCaloriePreview(opt.value);
                    }}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active
                          ? palette.surfaceElevated
                          : palette.bg,
                        borderColor: active ? palette.water : palette.border,
                      },
                    ]}
                  >
                    <ThemedText
                      variant="caption"
                      style={{
                        color: active ? palette.water : palette.textMuted,
                        fontWeight: active ? "700" : "500",
                      }}
                    >
                      {opt.label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
  },
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  controlsGroup: {
    gap: spacing.xs + 2,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs + 2,
  },
  filterChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  pressed: {
    opacity: 0.72,
  },
});
