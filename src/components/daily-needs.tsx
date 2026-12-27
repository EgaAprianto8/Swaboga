import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { SectionTitle, Segmented, TextLink } from "@/components/controls";
import { Icon } from "@/components/icon";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import type { UserProfile } from "@/types/nutrition";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { formatNumber } from "@/utils/number";
import { ACTIVITY_OPTIONS, GOAL_OPTIONS, PACE_OPTIONS } from "@/utils/nutrition";

type ViewMode = "amount" | "ratio";

const MODES = [
  { value: "amount", label: "Takaran" },
  { value: "ratio", label: "Proporsi" },
] as const;

/** Daily targets. Each row opens to show how its figure was worked out. */
export function DailyNeeds({ profile }: { profile: UserProfile }) {
  const { palette } = useAppTheme();
  const { saveProfile } = useSwaboga();
  const [mode, setMode] = useState<ViewMode>("amount");
  const [openLabel, setOpenLabel] = useState<string | null>(null);

  const macros = [
    {
      label: "Protein",
      grams: profile.targetProteinG,
      kcalPerGram: 4,
      color: palette.protein,
    },
    {
      label: "Karbohidrat",
      grams: profile.targetCarbsG,
      kcalPerGram: 4,
      color: palette.carbs,
    },
    {
      label: "Lemak",
      grams: profile.targetFatG,
      kcalPerGram: 9,
      color: palette.fat,
    },
  ].map((macro) => ({ ...macro, kcal: macro.grams * macro.kcalPerGram }));
  const macroKcal = Math.max(
    1,
    macros.reduce((sum, macro) => sum + macro.kcal, 0)
  );
  const activity = ACTIVITY_OPTIONS.find(
    (item) => item.value === profile.activityLevel
  );
  const goal = GOAL_OPTIONS.find((item) => item.value === profile.goal);
  const pace = PACE_OPTIONS.find(
    (item) => item.value === profile.goalPace
  )?.label.toLowerCase();
  const offset = profile.dailyCalories - profile.tdee;
  const adjustment = profile.calorieAdjustment;
  const kcal = (value: number) => `${formatNumber(Math.round(value))} kkal`;

  const rows: {
    label: string;
    amount: string;
    ratio: string;
    note: string;
    color?: string;
  }[] = [
    {
      label: "BMR",
      amount: kcal(profile.bmr),
      ratio: `${Math.round((profile.bmr / profile.tdee) * 100)}% dari TDEE`,
      note: "Energi yang dipakai tubuh saat istirahat total, dihitung dengan rumus Mifflin-St Jeor.",
    },
    {
      label: "TDEE",
      amount: kcal(profile.tdee),
      ratio: activity && adjustment === 0
        ? `${formatNumber(activity.multiplier, 3)} × BMR`
        : `${Math.round((profile.tdee / profile.bmr) * 100)}% dari BMR`,
      note:
        `Energi yang dipakai sehari penuh dengan aktivitas ${(activity?.label ?? "harian").toLowerCase()}` +
        (adjustment === 0
          ? "."
          : `, ${adjustment < 0 ? "dikurangi" : "ditambah"} ${kcal(Math.abs(adjustment))} dari evaluasi berat badan.`),
    },
    {
      label: "Target kalori",
      amount: kcal(profile.dailyCalories),
      ratio: `${Math.round((profile.dailyCalories / profile.tdee) * 100)}% dari TDEE`,
      note: !goal
        ? ""
        : offset === 0
          ? `${goal.label}, sama dengan TDEE.`
          : `${goal.label}, kecepatan ${pace}: ${kcal(Math.abs(offset))} di ${offset < 0 ? "bawah" : "atas"} TDEE.`,
    },
    ...macros.map((macro) => ({
      label: macro.label,
      amount: `${formatNumber(macro.grams)} g`,
      ratio: `${Math.round((macro.kcal / macroKcal) * 100)}%`,
      note: `${formatNumber(macro.grams)} g × ${macro.kcalPerGram} = ${kcal(macro.kcal)}.`,
      color: macro.color,
    })),
    {
      label: "Air minum",
      amount: `${formatNumber(profile.dailyWaterMl)} ml`,
      ratio: `${Math.round(profile.dailyWaterMl / 250)} gelas`,
      note: "Sekitar 35 ml per kg berat badan.",
    },
  ];

  return (
    <View>
      <SectionTitle title="Kebutuhan harian" />
      <Segmented options={MODES} value={mode} onChange={setMode} />
      <View accessible={false} style={styles.bar}>
        {macros.map((macro) => (
          <View
            key={macro.label}
            style={{ flex: macro.kcal, backgroundColor: macro.color }}
          />
        ))}
      </View>
      {rows.map((row) => {
        const open = openLabel === row.label;
        return (
          <View
            key={row.label}
            style={[styles.row, { borderBottomColor: palette.separator }]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              onPress={() => {
                triggerSelectionHaptic();
                setOpenLabel(open ? null : row.label);
              }}
              style={({ pressed }) => [
                styles.rowButton,
                pressed && styles.pressed,
              ]}
            >
              {row.color ? (
                <View style={[styles.swatch, { backgroundColor: row.color }]} />
              ) : null}
              <ThemedText style={styles.flexOne}>{row.label}</ThemedText>
              <ThemedText style={{ fontWeight: "700" }}>
                {mode === "amount" ? row.amount : row.ratio}
              </ThemedText>
              <Icon
                name={open ? "up" : "down"}
                size={18}
                color={palette.textMuted}
              />
            </Pressable>
            {open ? (
              <ThemedText variant="caption" style={styles.note}>
                {row.note}
              </ThemedText>
            ) : null}
            {open && row.label === "TDEE" && adjustment !== 0 ? (
              <TextLink
                title="Hapus penyesuaian"
                onPress={() =>
                  void saveProfile({ ...profile, calorieAdjustment: 0 })
                }
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  bar: {
    height: 14,
    marginTop: 14,
    marginBottom: 8,
    borderRadius: 7,
    flexDirection: "row",
    gap: 3,
    overflow: "hidden",
  },
  row: {
    borderBottomWidth: 1,
  },
  rowButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  swatch: {
    width: 11,
    height: 11,
    borderRadius: 4,
  },
  note: {
    paddingBottom: 12,
  },
});
