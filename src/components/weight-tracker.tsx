import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import {
  ErrorNote,
  IconButton,
  SectionTitle,
  TextLink,
} from "@/components/controls";
import { ThemedInput } from "@/components/themed-input";
import { ThemedText } from "@/components/themed-text";
import { useTodayKey } from "@/hooks/use-current-time";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import type { UserProfile } from "@/types/nutrition";
import {
  formatDisplayDate,
  formatFullDate,
  parseDateKey,
  shiftDateKey,
} from "@/utils/date";
import { estimateDaysToTarget } from "@/utils/goal";
import { triggerSelectionHaptic, triggerSuccessHaptic } from "@/utils/haptics";
import { formatNumber, formatWeight, parseDecimalInput } from "@/utils/number";
import { computeBmiSummary, GOAL_OPTIONS } from "@/utils/nutrition";
import { describeReview, estimateDaysAtTrend } from "@/utils/target-review";

const MIN_KG = 30;
const MAX_KG = 250;
const BMI_MIN = 15;
const BMI_MAX = 30;

/** Weight entry with the BMI it leads to, shown before it is saved. */
export function WeightTracker({ profile }: { profile: UserProfile }) {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { weightLogs, targetReview, logWeight } = useSwaboga();
  const todayKey = useTodayKey();
  // Null follows the saved weight until the user changes the figure.
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const text = draft ?? formatWeight(profile.weightKg);
  const weight = parseDecimalInput(text);
  const valid = weight >= MIN_KG && weight <= MAX_KG;
  const shownWeight = valid ? weight : profile.weightKg;
  const bmi = computeBmiSummary(shownWeight, profile.heightCm);
  const toTarget =
    Math.round((shownWeight - profile.targetWeightKg) * 10) / 10;

  // Once the weights prove the forecast wrong, the date follows the weights.
  const daysToTarget = targetReview
    ? estimateDaysAtTrend(
        shownWeight,
        profile.targetWeightKg,
        targetReview.actualWeeklyKg
      )
    : estimateDaysToTarget({ ...profile, weightKg: shownWeight });

  const weekStart = shiftDateKey(todayKey, -6);
  const weighedDays = new Set(
    weightLogs
      .map((log) => log.dateKey)
      .filter((dateKey) => dateKey >= weekStart)
  ).size;

  const change = (next: string) => {
    setErrorText(null);
    setDraft(next);
  };
  const step = (delta: number) =>
    change(formatWeight(Math.min(MAX_KG, Math.max(MIN_KG, shownWeight + delta))));

  const save = async () => {
    if (!valid) {
      setErrorText(`Isi berat antara ${MIN_KG} dan ${MAX_KG} kg.`);
      return;
    }
    setSaving(true);
    try {
      const newGoal = await logWeight(Math.round(weight * 10) / 10);
      setDraft(null);
      triggerSuccessHaptic();
      const goalLabel = GOAL_OPTIONS.find(
        (item) => item.value === newGoal
      )?.label;
      showToast(
        `Berat ${formatWeight(weight)} kg tersimpan.` +
          (goalLabel ? ` Tujuan kini ${goalLabel.toLowerCase()}.` : "")
      );
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan berat badan."
      );
    } finally {
      setSaving(false);
    }
  };

  const zones = [
    { label: "Kurus", size: 18.5 - BMI_MIN, color: palette.underweight },
    { label: "Normal", size: 25 - 18.5, color: palette.onTarget },
    { label: "Lebih", size: 27 - 25, color: palette.carbs },
    { label: "Obesitas", size: BMI_MAX - 27, color: palette.overTarget },
  ];
  const markerPercent = Math.max(
    1,
    Math.min(99, ((bmi.bmi - BMI_MIN) / (BMI_MAX - BMI_MIN)) * 100)
  );

  return (
    <View>
      <SectionTitle
        title="Berat badan"
        right={
          <ThemedText variant="subhead">
            target {formatNumber(profile.targetWeightKg, 1)} kg
          </ThemedText>
        }
      />
      <View style={styles.entry}>
        <IconButton
          icon="minus"
          label="Kurangi 0,1 kg"
          size={52}
          color={palette.accentText}
          background={palette.surfaceElevated}
          onPress={() => step(-0.1)}
        />
        <View style={styles.value}>
          <ThemedInput
            accessibilityLabel="Berat badan dalam kg"
            keyboardType="decimal-pad"
            maxLength={5}
            selectTextOnFocus
            value={text}
            onChangeText={change}
            style={styles.valueInput}
          />
          <ThemedText>kg</ThemedText>
        </View>
        <IconButton
          icon="plus"
          label="Tambah 0,1 kg"
          size={52}
          color={palette.accentText}
          background={palette.surfaceElevated}
          onPress={() => step(0.1)}
        />
      </View>

      <View style={styles.scale}>
        <View style={styles.zones}>
          {zones.map((zone) => (
            <View
              key={zone.label}
              style={{ flex: zone.size, backgroundColor: zone.color }}
            />
          ))}
        </View>
        <View
          style={[
            styles.marker,
            { left: `${markerPercent}%`, backgroundColor: palette.text },
          ]}
        />
      </View>
      <View style={styles.zoneLabels}>
        <ThemedText style={[styles.zoneLabel, { width: "23.3%" }]}>Kurus</ThemedText>
        <ThemedText style={[styles.zoneLabel, { width: "43.3%" }]}>Normal</ThemedText>
        <ThemedText style={[styles.zoneLabel, { width: "14%" }]}>Lebih</ThemedText>
        <ThemedText numberOfLines={1} style={styles.zoneLabel}>
          Obesitas
        </ThemedText>
      </View>
      <ThemedText variant="subhead" style={[styles.bmi, { color: palette.text }]}>
        IMT {formatNumber(bmi.bmi, 1)}, {bmi.label.toLowerCase()}.{" "}
        {toTarget === 0
          ? "Sudah di berat target."
          : `${formatNumber(Math.abs(toTarget), 1)} kg ${toTarget > 0 ? "di atas" : "di bawah"} target.`}
        {daysToTarget === null
          ? ""
          : ` Perkiraan tercapai ${formatFullDate(parseDateKey(shiftDateKey(todayKey, daysToTarget)))}.`}
      </ThemedText>

      {targetReview ? (
        <View style={styles.review}>
          <ThemedText variant="subhead" style={styles.reviewText}>
            {describeReview(profile.goal, targetReview)}.
          </ThemedText>
          <TextLink
            title="Evaluasi"
            trailingIcon="right"
            onPress={() => router.push("/target-review")}
          />
        </View>
      ) : weighedDays < 2 ? (
        <ThemedText variant="caption" style={styles.hint}>
          Catat 2–3 kali seminggu supaya target kalori bisa dievaluasi.
        </ThemedText>
      ) : null}

      {errorText ? <ErrorNote message={errorText} /> : null}
      <Button
        title={valid ? `Catat ${formatWeight(weight)} kg` : "Catat berat"}
        loading={saving}
        onPress={() => void save()}
      />

      {weightLogs.length > 0 ? (
        <View style={styles.logs}>
          {weightLogs.slice(0, 4).map((log) => (
            <Pressable
              key={log.id}
              accessibilityRole="button"
              accessibilityHint="Pakai angka ini"
              onPress={() => {
                triggerSelectionHaptic();
                change(formatWeight(log.weightKg));
              }}
              style={styles.log}
            >
              <ThemedText variant="caption">
                {formatDisplayDate(log.dateKey, todayKey)}{" "}
                <ThemedText
                  variant="caption"
                  style={{ color: palette.text, fontWeight: "700" }}
                >
                  {formatWeight(log.weightKg)} kg
                </ThemedText>
              </ThemedText>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  entry: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  value: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  valueInput: {
    width: 130,
    minHeight: 60,
    fontSize: 46,
    fontWeight: "800",
    letterSpacing: -1.8,
    textAlign: "center",
  },
  scale: {
    height: 32,
    marginTop: 12,
    justifyContent: "center",
  },
  zones: {
    height: 12,
    borderRadius: 6,
    flexDirection: "row",
    gap: 3,
    overflow: "hidden",
  },
  marker: {
    position: "absolute",
    top: 0,
    width: 4,
    height: 32,
    marginLeft: -2,
    borderRadius: 2,
  },
  zoneLabels: {
    marginTop: 4,
    flexDirection: "row",
  },
  zoneLabel: {
    fontSize: 12,
    lineHeight: 16,
  },
  review: {
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  hint: {
    marginBottom: 12,
  },
  reviewText: {
    flex: 1,
  },
  bmi: {
    marginTop: 10,
    marginBottom: 14,
  },
  logs: {
    marginTop: 4,
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 18,
  },
  log: {
    minHeight: 40,
    justifyContent: "center",
  },
});
