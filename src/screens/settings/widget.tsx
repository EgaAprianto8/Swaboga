import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import {
  LabeledControl,
  Segmented,
  type SegmentOption,
} from "@/components/controls";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { SwabogaInteractiveWidgetCard } from "@/components/swaboga-widget-preview";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { triggerSelectionHaptic } from "@/utils/haptics";
import type {
  SwabogaWidgetSnapshot,
  WidgetCalorieState,
  WidgetDayPhase,
} from "@/widgets/swaboga-daily-widget.types";

type PhasePreviewOption = "auto" | WidgetDayPhase;
type CaloriePreviewOption = "real" | Exclude<WidgetCalorieState, "on_target">;

const PHASE_OPTIONS: readonly SegmentOption<PhasePreviewOption>[] = [
  { value: "auto", label: "Otomatis" },
  { value: "pagi", label: "Pagi" },
  { value: "siang", label: "Siang" },
  { value: "malam", label: "Malam" },
];
const CALORIE_OPTIONS: readonly SegmentOption<CaloriePreviewOption>[] = [
  { value: "real", label: "Asli" },
  { value: "empty", label: "Kosong" },
  { value: "under", label: "Kurang" },
  { value: "over", label: "Lebih" },
];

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
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <SubScreenHeader title="Widget layar utama" />
      <ScrollView contentContainerStyle={styles.container}>
        <SwabogaInteractiveWidgetCard
          snapshot={previewWidgetSnapshot}
          onPress={() => {
            triggerSelectionHaptic();
            router.push("/log-meal");
          }}
        />
        <LabeledControl label="Waktu">
          <Segmented
            options={PHASE_OPTIONS}
            value={phasePreview}
            onChange={setPhasePreview}
          />
        </LabeledControl>
        <LabeledControl label="Kondisi kalori">
          <Segmented
            options={CALORIE_OPTIONS}
            value={caloriePreview}
            onChange={setCaloriePreview}
          />
        </LabeledControl>
        <Button
          title="Perbarui widget"
          onPress={() => {
            triggerSelectionHaptic();
            const synced = syncWidgetNow();
            showToast(
              synced ? "Widget diperbarui." : "Widget tidak ada di perangkat ini.",
              "info"
            );
          }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  container: {
    paddingTop: 6,
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 16,
  },
});
