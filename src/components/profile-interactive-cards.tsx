import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { Button } from "@/components/button";
import { PlatformIcon } from "@/components/platform-icon";
import { ProgressBar } from "@/components/progress-bar";
import { ThemedText } from "@/components/themed-text";
import { WeightAvatarBadge } from "@/components/weight-visuals";
import { useTodayKey } from "@/hooks/use-current-time";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import type { UserProfile, WeightLog } from "@/types/nutrition";
import { formatDisplayDate } from "@/utils/date";
import { triggerSelectionHaptic } from "@/utils/haptics";
import {
  ACTIVITY_OPTIONS,
  computeBmiSummary,
  GOAL_OPTIONS,
} from "@/utils/nutrition";
import { parseDecimalInput } from "@/utils/number";

type NeedsViewMode = "amount" | "ratio";
type NeedRowKey =
  | "bmr"
  | "tdee"
  | "calories"
  | "protein"
  | "carbs"
  | "fat"
  | "water";

interface DailyNeedsInteractiveCardProps {
  profile: UserProfile;
}

interface NeedDetailItem {
  key: NeedRowKey;
  label: string;
  primaryValue: string;
  secondaryValue: string;
  insight: string;
  highlightColor?: string;
}

/**
 * Interactive card displaying daily metabolic targets, visual macro calorie shares,
 * a toggle between absolute amounts and proportions, and expandable metric insights.
 */
export function DailyNeedsInteractiveCard({
  profile,
}: DailyNeedsInteractiveCardProps) {
  const { palette } = useAppTheme();
  const [viewMode, setViewMode] = useState<NeedsViewMode>("amount");
  const [selectedKey, setSelectedKey] = useState<NeedRowKey | null>("calories");

  const proteinKcal = Math.round(profile.targetProteinG * 4);
  const carbsKcal = Math.round(profile.targetCarbsG * 4);
  const fatKcal = Math.round(profile.targetFatG * 9);
  const totalMacroKcal = Math.max(1, proteinKcal + carbsKcal + fatKcal);

  const proteinPct = Math.round((proteinKcal / totalMacroKcal) * 100);
  const fatPct = Math.round((fatKcal / totalMacroKcal) * 100);
  const carbsPct = Math.max(0, 100 - proteinPct - fatPct);

  const activityMeta = ACTIVITY_OPTIONS.find(
    (item) => item.value === profile.activityLevel
  );
  const goalMeta = GOAL_OPTIONS.find((item) => item.value === profile.goal);
  const netDeltaFromTdee = profile.dailyCalories - profile.tdee;
  const netDeltaLabel =
    netDeltaFromTdee === 0
      ? "Seimbang TDEE"
      : `${netDeltaFromTdee > 0 ? "+" : ""}${netDeltaFromTdee} kkal`;
  const glassCount = Math.max(1, Math.round(profile.dailyWaterMl / 250));

  const items: NeedDetailItem[] = [
    {
      key: "bmr",
      label: "BMR (Energi Basal)",
      primaryValue: `${profile.bmr} kkal`,
      secondaryValue: "Istirahat penuh",
      insight:
        "Energi minimum tubuh saat istirahat total untuk menjaga fungsi organ (dihitung dengan rumus Mifflin-St Jeor).",
    },
    {
      key: "tdee",
      label: "TDEE (Total Harian)",
      primaryValue: `${profile.tdee} kkal`,
      secondaryValue: activityMeta
        ? `${activityMeta.multiplier}x BMR`
        : "Aktif",
      insight: activityMeta
        ? `${activityMeta.label} (${activityMeta.multiplier}x BMR): ${activityMeta.description}.`
        : "Estimasi pembakaran energi total harian termasuk aktivitas fisikmu.",
    },
    {
      key: "calories",
      label: "Target Kalori Harian",
      primaryValue: `${profile.dailyCalories} kkal`,
      secondaryValue: netDeltaLabel,
      highlightColor: palette.accentText,
      insight: goalMeta
        ? netDeltaFromTdee === 0
          ? `${goalMeta.label}: ${goalMeta.description}.`
          : `${goalMeta.label}: ${goalMeta.description} (selisih ${netDeltaLabel} dari TDEE).`
        : "Target kalori harian yang disesuaikan dengan tujuan berat badanmu.",
    },
    {
      key: "protein",
      label: "Target Protein",
      primaryValue: `${profile.targetProteinG} g`,
      secondaryValue: `${proteinPct}% · ${proteinKcal} kkal`,
      highlightColor: palette.protein,
      insight: `${profile.targetProteinG} g × 4 kkal = ${proteinKcal} kkal (${proteinPct}% porsi makro) untuk menjaga & memulihkan otot.`,
    },
    {
      key: "carbs",
      label: "Target Karbohidrat",
      primaryValue: `${profile.targetCarbsG} g`,
      secondaryValue: `${carbsPct}% · ${carbsKcal} kkal`,
      highlightColor: palette.carbs,
      insight: `${profile.targetCarbsG} g × 4 kkal = ${carbsKcal} kkal (${carbsPct}% porsi makro) sebagai sumber energi utama.`,
    },
    {
      key: "fat",
      label: "Target Lemak",
      primaryValue: `${profile.targetFatG} g`,
      secondaryValue: `${fatPct}% · ${fatKcal} kkal`,
      highlightColor: palette.fat,
      insight: `${profile.targetFatG} g × 9 kkal = ${fatKcal} kkal (${fatPct}% porsi makro) untuk hormon dan penyerapan vitamin.`,
    },
    {
      key: "water",
      label: "Target Air Minum",
      primaryValue: `${profile.dailyWaterMl} ml`,
      secondaryValue: `${glassCount} gelas @250 ml`,
      highlightColor: palette.water,
      insight: `Setara ±${glassCount} gelas ukuran 250 ml per hari (dihitung ~35 ml × ${profile.weightKg} kg berat badan).`,
    },
  ];

  const handleSelectRow = (key: NeedRowKey) => {
    triggerSelectionHaptic();
    setSelectedKey((prev) => (prev === key ? null : key));
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}
    >
      <View style={styles.headerBetween}>
        <View style={styles.flexOne}>
          <ThemedText variant="headline">Rincian Kebutuhan Harian</ThemedText>
          <ThemedText variant="caption">
            Ketuk tiap item untuk lihat penjelasan & konversi
          </ThemedText>
        </View>

        <View
          style={[
            styles.modeToggleBar,
            {
              backgroundColor: palette.surfaceElevated,
              borderColor: palette.border,
            },
          ]}
        >
          {(
            [
              { key: "amount", label: "Takaran" },
              { key: "ratio", label: "Proporsi" },
            ] as const
          ).map((tab) => {
            const active = viewMode === tab.key;
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="button"
                onPress={() => {
                  triggerSelectionHaptic();
                  setViewMode(tab.key);
                }}
                style={[
                  styles.modeTogglePill,
                  active && { backgroundColor: palette.accent },
                ]}
              >
                <ThemedText
                  variant="caption"
                  style={{
                    color: active ? palette.onTint : palette.textMuted,
                    fontWeight: active ? "700" : "500",
                    fontSize: 11,
                  }}
                >
                  {tab.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View
        style={[
          styles.macroMixBox,
          {
            backgroundColor: palette.surfaceElevated,
            borderColor: palette.border,
          },
        ]}
      >
        <View style={styles.macroBarTrack}>
          <View
            style={[
              styles.macroBarSegment,
              {
                flex: Math.max(8, proteinPct),
                backgroundColor: palette.protein,
              },
            ]}
          />
          <View
            style={[
              styles.macroBarSegment,
              {
                flex: Math.max(8, carbsPct),
                backgroundColor: palette.carbs,
              },
            ]}
          />
          <View
            style={[
              styles.macroBarSegment,
              {
                flex: Math.max(8, fatPct),
                backgroundColor: palette.fat,
              },
            ]}
          />
        </View>

        <View style={styles.macroLegendRow}>
          {(
            [
              {
                key: "protein" as const,
                label: `Protein ${proteinPct}%`,
                color: palette.protein,
              },
              {
                key: "carbs" as const,
                label: `Karbo ${carbsPct}%`,
                color: palette.carbs,
              },
              {
                key: "fat" as const,
                label: `Lemak ${fatPct}%`,
                color: palette.fat,
              },
            ] as const
          ).map((macro) => {
            const selected = selectedKey === macro.key;
            return (
              <Pressable
                key={macro.key}
                accessibilityRole="button"
                onPress={() => handleSelectRow(macro.key)}
                style={[
                  styles.macroLegendChip,
                  {
                    backgroundColor: selected
                      ? palette.surface
                      : "transparent",
                    borderColor: selected ? macro.color : "transparent",
                  },
                ]}
              >
                <View
                  style={[styles.macroDot, { backgroundColor: macro.color }]}
                />
                <ThemedText
                  variant="caption"
                  style={[
                    styles.tabularNum,
                    {
                      color: selected ? palette.text : palette.textMuted,
                      fontWeight: selected ? "700" : "600",
                      fontSize: 11,
                    },
                  ]}
                >
                  {macro.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.rowsContainer}>
        {items.map((item, idx) => {
          const isSelected = selectedKey === item.key;
          const displayValue =
            viewMode === "amount" ? item.primaryValue : item.secondaryValue;

          return (
            <View
              key={item.key}
              style={
                idx < items.length - 1
                  ? {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: palette.separator,
                    }
                  : undefined
              }
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isSelected }}
                onPress={() => handleSelectRow(item.key)}
                style={({ pressed }) => [
                  styles.interactiveRow,
                  isSelected && {
                    backgroundColor: palette.surfaceElevated,
                    borderRadius: radius.sm,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.rowLabelLeft}>
                  <ThemedText
                    variant="body"
                    style={{
                      color: isSelected ? palette.text : palette.textMuted,
                      fontWeight: isSelected ? "600" : "400",
                    }}
                  >
                    {item.label}
                  </ThemedText>
                </View>

                <View style={styles.rowValueRight}>
                  <ThemedText
                    variant="subhead"
                    style={[
                      styles.tabularNum,
                      {
                        fontWeight: "700",
                        color: item.highlightColor ?? palette.text,
                      },
                    ]}
                  >
                    {displayValue}
                  </ThemedText>
                  <PlatformIcon
                    sf={isSelected ? "chevron.up" : "chevron.down"}
                    material={
                      isSelected ? "keyboard-arrow-up" : "keyboard-arrow-down"
                    }
                    size={16}
                    color={palette.textSubtle}
                  />
                </View>
              </Pressable>

              {isSelected ? (
                <View
                  style={[
                    styles.insightBox,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: item.highlightColor ?? palette.border,
                    },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    style={{ color: palette.text, lineHeight: 17 }}
                  >
                    {item.insight}
                  </ThemedText>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

interface WeightTrackerInteractiveCardProps {
  profile: UserProfile;
  weightLogs: WeightLog[];
  weightInput: string;
  onChangeWeightInput: (next: string) => void;
  savingWeight: boolean;
  weightFeedback: string | null;
  onSaveWeight: () => void;
}

const WEIGHT_DELTAS = [-0.5, -0.1, 0.1, 0.5] as const;

/**
 * Interactive body-weight tracker card with quick delta steppers, live BMI preview,
 * target weight comparison pill, and clickable recent weigh-in history chips.
 */
export function WeightTrackerInteractiveCard({
  profile,
  weightLogs,
  weightInput,
  onChangeWeightInput,
  savingWeight,
  weightFeedback,
  onSaveWeight,
}: WeightTrackerInteractiveCardProps) {
  const { palette } = useAppTheme();
  const todayKey = useTodayKey();

  const numericCandidate = parseDecimalInput(weightInput);
  const previewWeightKg =
    Number.isFinite(numericCandidate) &&
    numericCandidate >= 25 &&
    numericCandidate <= 300
      ? Math.round(numericCandidate * 10) / 10
      : profile.weightKg;

  const liveBmi = computeBmiSummary(previewWeightKg, profile.heightCm);
  const targetWeight = profile.targetWeightKg;
  const targetDelta =
    typeof targetWeight === "number"
      ? Math.round((previewWeightKg - targetWeight) * 10) / 10
      : null;

  const targetStatusText =
    targetDelta === null
      ? "Belum set target berat"
      : Math.abs(targetDelta) < 0.2
        ? "Sesuai target berat"
        : targetDelta > 0
          ? `${targetDelta} kg menuju ${targetWeight} kg`
          : `+${Math.abs(targetDelta)} kg menuju ${targetWeight} kg`;

  const applyStep = (delta: number) => {
    triggerSelectionHaptic();
    const base =
      Number.isFinite(numericCandidate) && numericCandidate >= 25
        ? numericCandidate
        : profile.weightKg;
    const stepped = Math.min(250, Math.max(30, Math.round((base + delta) * 10) / 10));
    onChangeWeightInput(String(stepped));
  };

  const recentLogs = weightLogs.slice(0, 4);
  const previewDiffFromCurrent =
    Math.round((previewWeightKg - profile.weightKg) * 10) / 10;

  // Target progress from oldest recorded log (or current profile weight) toward targetWeightKg.
  const baselineWeight =
    weightLogs.length > 0
      ? weightLogs[weightLogs.length - 1].weightKg
      : profile.weightKg;
  const totalGoalSpan =
    typeof targetWeight === "number"
      ? Math.abs(baselineWeight - targetWeight)
      : 0;
  const remainingGoalDist =
    typeof targetWeight === "number"
      ? Math.abs(previewWeightKg - targetWeight)
      : 0;
  const targetProgressRatio =
    typeof targetWeight === "number"
      ? totalGoalSpan < 0.2
        ? Math.abs(previewWeightKg - targetWeight) < 0.2
          ? 1
          : 0.5
        : Math.max(
            0.08,
            Math.min(1, 1 - remainingGoalDist / Math.max(0.2, totalGoalSpan))
          )
      : null;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}
    >
      <View style={styles.headerBetween}>
        <View style={styles.weightTitleLeft}>
          <View
            style={[
              styles.weightIconFrame,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
              },
            ]}
          >
            <PlatformIcon
              sf="scalemass.fill"
              material="monitor-weight"
              size={18}
              color={palette.accent}
            />
          </View>
          <View style={styles.flexOne}>
            <ThemedText variant="headline">Perbarui Berat Badan</ThemedText>
            <ThemedText variant="caption" style={styles.tabularNum}>
              Saat ini {profile.weightKg} kg · {targetStatusText}
            </ThemedText>
          </View>
        </View>
      </View>

      <View
        style={[
          styles.avatarBanner,
          {
            backgroundColor: palette.surfaceElevated,
            borderColor: palette.border,
          },
        ]}
      >
        <WeightAvatarBadge
          bmiSummary={liveBmi}
          weightDelta={previewDiffFromCurrent}
          size={58}
        />
        <View style={styles.avatarInfoCol}>
          <View style={styles.avatarBadgesRow}>
            <View
              style={[
                styles.bmiPreviewBadge,
                {
                  backgroundColor: palette.accentSoft,
                  borderColor: palette.border,
                },
              ]}
            >
              <ThemedText
                variant="caption"
                style={[
                  styles.tabularNum,
                  { color: palette.accentText, fontWeight: "700" },
                ]}
              >
                IMT {liveBmi.bmi} · {liveBmi.label}
              </ThemedText>
            </View>
            {Math.abs(previewDiffFromCurrent) >= 0.05 ? (
              <View
                style={[
                  styles.bmiPreviewBadge,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <ThemedText
                  variant="caption"
                  style={[
                    styles.tabularNum,
                    {
                      color:
                        previewDiffFromCurrent < 0
                          ? palette.accentText
                          : palette.carbs,
                      fontWeight: "700",
                    },
                  ]}
                >
                  {previewDiffFromCurrent > 0
                    ? `+${previewDiffFromCurrent}`
                    : previewDiffFromCurrent}{" "}
                  kg
                </ThemedText>
              </View>
            ) : null}
          </View>

          {typeof targetWeight === "number" && targetProgressRatio !== null ? (
            <View style={styles.targetProgressBox}>
              <ProgressBar
                value={Math.round(targetProgressRatio * 100)}
                max={100}
                color={palette.accent}
                height={5}
              />
              <ThemedText
                variant="caption"
                style={[styles.tabularNum, { fontSize: 11 }]}
              >
                Progres menuju target {targetWeight} kg
              </ThemedText>
            </View>
          ) : (
            <ThemedText variant="caption" style={{ fontSize: 11 }}>
              Sesuaikan angka atau ketuk tombol cepat untuk lihat perubahan IMT
            </ThemedText>
          )}
        </View>
      </View>

      <View style={styles.stepperRow}>
        {WEIGHT_DELTAS.map((delta) => (
          <Pressable
            key={delta}
            accessibilityRole="button"
            onPress={() => applyStep(delta)}
            style={({ pressed }) => [
              styles.stepperChip,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
              },
              pressed && styles.pressed,
            ]}
          >
            <ThemedText
              variant="caption"
              style={[
                styles.tabularNum,
                { color: palette.text, fontWeight: "600" },
              ]}
            >
              {delta > 0 ? `+${delta}` : delta} kg
            </ThemedText>
          </Pressable>
        ))}
      </View>

      <View style={styles.weightFormRow}>
        <View
          style={[
            styles.weightInputBox,
            {
              backgroundColor: palette.surfaceElevated,
              borderColor: palette.border,
            },
          ]}
        >
          <TextInput
            value={weightInput}
            onChangeText={onChangeWeightInput}
            keyboardType="decimal-pad"
            placeholder="Misal: 64.5"
            placeholderTextColor={palette.textSubtle}
            style={[
              styles.weightTextInput,
              styles.tabularNum,
              { color: palette.text },
            ]}
          />
          <ThemedText variant="caption" style={{ fontWeight: "600" }}>
            kg
          </ThemedText>
        </View>
        <Button
          title="Catat"
          loading={savingWeight}
          onPress={onSaveWeight}
        />
      </View>

      {weightFeedback ? (
        <ThemedText variant="caption" style={{ color: palette.accentText }}>
          {weightFeedback}
        </ThemedText>
      ) : null}

      {recentLogs.length > 0 ? (
        <View
          style={[
            styles.recentLogsWrap,
            { borderTopColor: palette.separator },
          ]}
        >
          <ThemedText variant="caption">Riwayat timbangan terakhir:</ThemedText>
          <View style={styles.recentChipsRow}>
            {recentLogs.map((log, idx) => {
              const older = recentLogs[idx + 1];
              const diff =
                older !== undefined
                  ? Math.round((log.weightKg - older.weightKg) * 10) / 10
                  : null;
              return (
                <Pressable
                  key={log.id}
                  accessibilityRole="button"
                  onPress={() => {
                    triggerSelectionHaptic();
                    onChangeWeightInput(String(log.weightKg));
                  }}
                  style={({ pressed }) => [
                    styles.recentLogChip,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    style={[styles.tabularNum, { fontWeight: "600" }]}
                  >
                    {formatDisplayDate(log.dateKey, todayKey)} · {log.weightKg} kg
                  </ThemedText>
                  {diff !== null && diff !== 0 ? (
                    <ThemedText
                      variant="caption"
                      style={[
                        styles.tabularNum,
                        {
                          fontSize: 10,
                          color: diff < 0 ? palette.accentText : palette.carbs,
                          fontWeight: "700",
                        },
                      ]}
                    >
                      {diff > 0 ? `+${diff}` : diff}
                    </ThemedText>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm + 2,
  },
  flexOne: {
    flex: 1,
  },
  headerBetween: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  modeToggleBar: {
    flexDirection: "row",
    borderRadius: radius.full,
    borderWidth: 1,
    padding: 2,
    gap: 2,
  },
  modeTogglePill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  macroMixBox: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.sm + 2,
    gap: spacing.xs + 2,
  },
  macroBarTrack: {
    flexDirection: "row",
    height: 8,
    borderRadius: radius.full,
    overflow: "hidden",
    gap: 2,
  },
  macroBarSegment: {
    height: "100%",
    borderRadius: radius.full,
  },
  macroLegendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  macroLegendChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  macroDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  rowsContainer: {
    gap: 0,
  },
  interactiveRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs + 2,
    gap: spacing.sm,
  },
  rowLabelLeft: {
    flex: 1,
  },
  rowValueRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  insightBox: {
    marginBottom: spacing.xs + 2,
    marginHorizontal: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 4,
    borderRadius: radius.sm,
    borderLeftWidth: 2.5,
  },
  bmiPreviewBadge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  weightTitleLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  weightIconFrame: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.sm + 2,
  },
  avatarInfoCol: {
    flex: 1,
    gap: 6,
  },
  avatarBadgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  targetProgressBox: {
    gap: 3,
  },
  stepperRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs + 2,
  },
  stepperChip: {
    flex: 1,
    minWidth: 64,
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: spacing.xs + 2,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  weightFormRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  weightInputBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingHorizontal: spacing.sm + 4,
    minHeight: 44,
    gap: spacing.xs,
  },
  weightTextInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: spacing.xs + 4,
  },
  recentLogsWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
    gap: spacing.xs + 2,
  },
  recentChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  recentLogChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  pressed: {
    opacity: 0.72,
  },
});
