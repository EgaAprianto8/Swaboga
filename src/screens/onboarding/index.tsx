import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { colors, radius, spacing, useBrandColors } from "@/theme";
import type { ActivityLevel, Gender, GoalType } from "@/types/nutrition";
import {
  ACTIVITY_OPTIONS,
  calculateNutritionTargets,
  GOAL_OPTIONS,
} from "@/utils/nutrition";

export function OnboardingScreen() {
  const router = useRouter();
  const brand = useBrandColors();
  const { profile, saveProfile } = useSwaboga();

  const [name, setName] = useState(profile?.name ?? "");
  const [gender, setGender] = useState<Gender>(profile?.gender ?? "male");
  const [ageText, setAgeText] = useState(String(profile?.age ?? 22));
  const [heightText, setHeightText] = useState(String(profile?.heightCm ?? 170));
  const [weightText, setWeightText] = useState(String(profile?.weightKg ?? 65));
  const [targetWeightText, setTargetWeightText] = useState(
    String(profile?.targetWeightKg ?? 62)
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile?.activityLevel ?? "light"
  );
  const [goal, setGoal] = useState<GoalType>(profile?.goal ?? "maintain");
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const parsedInput = useMemo(() => {
    const age = Number(ageText);
    const heightCm = Number(heightText);
    const weightKg = Number(weightText);
    const targetWeightKg = Number(targetWeightText || weightText);
    return {
      name: name.trim() || "Pengguna Swaboga",
      gender,
      age: Number.isFinite(age) && age > 0 ? age : 22,
      heightCm: Number.isFinite(heightCm) && heightCm > 0 ? heightCm : 170,
      weightKg: Number.isFinite(weightKg) && weightKg > 0 ? weightKg : 65,
      targetWeightKg:
        Number.isFinite(targetWeightKg) && targetWeightKg > 0
          ? targetWeightKg
          : 65,
      activityLevel,
      goal,
    };
  }, [
    activityLevel,
    ageText,
    gender,
    goal,
    heightText,
    name,
    targetWeightText,
    weightText,
  ]);

  const preview = useMemo(
    () => calculateNutritionTargets(parsedInput),
    [parsedInput]
  );

  const handleSave = async () => {
    const age = Number(ageText);
    const heightCm = Number(heightText);
    const weightKg = Number(weightText);
    const targetWeightKg = Number(targetWeightText || weightText);

    if (!Number.isFinite(age) || age < 12 || age > 100) {
      setErrorText("Usia harus antara 12 hingga 100 tahun.");
      return;
    }
    if (!Number.isFinite(heightCm) || heightCm < 100 || heightCm > 240) {
      setErrorText("Tinggi badan harus antara 100 hingga 240 cm.");
      return;
    }
    if (!Number.isFinite(weightKg) || weightKg < 30 || weightKg > 250) {
      setErrorText("Berat badan harus antara 30 hingga 250 kg.");
      return;
    }
    if (
      !Number.isFinite(targetWeightKg) ||
      targetWeightKg < 30 ||
      targetWeightKg > 250
    ) {
      setErrorText("Target berat badan harus antara 30 hingga 250 kg.");
      return;
    }

    setErrorText(null);
    setSaving(true);
    try {
      await saveProfile({
        name: name.trim() || "Pengguna Swaboga",
        gender,
        age,
        heightCm,
        weightKg,
        targetWeightKg,
        activityLevel,
        goal,
      });
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan profil."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {/* Live preview card */}
      <View style={[styles.previewCard, { backgroundColor: brand.accentSoft }]}>
        <ThemedText
          variant="caption"
          style={{ color: brand.accentText, fontWeight: "700" }}
        >
          ESTIMASI KEBUTUHAN HARIAN
        </ThemedText>
        <View style={styles.previewMainRow}>
          <ThemedText variant="largeTitle" style={{ color: brand.accentText }}>
            {preview.dailyCalories} kkal
          </ThemedText>
          <ThemedText variant="caption" style={{ color: brand.accentText }}>
            BMR {preview.bmr} · TDEE {preview.tdee}
          </ThemedText>
        </View>
        <View style={styles.previewMacros}>
          <ThemedText variant="subhead" style={{ color: brand.accentText }}>
            Protein {preview.targetProteinG}g
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.accentText }}>
            Karbo {preview.targetCarbsG}g
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.accentText }}>
            Lemak {preview.targetFatG}g
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.accentText }}>
            Air {preview.dailyWaterMl}ml
          </ThemedText>
        </View>
      </View>

      {/* Basic identity */}
      <View style={styles.card}>
        <ThemedText variant="headline">Data Tubuh</ThemedText>

        <View style={styles.field}>
          <ThemedText variant="caption">Nama Panggilan (Opsional)</ThemedText>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Misal: Ega"
            placeholderTextColor={colors.secondaryLabel}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <ThemedText variant="caption">Jenis Kelamin</ThemedText>
          <View style={styles.segmentRow}>
            {(
              [
                { value: "male", label: "Pria" },
                { value: "female", label: "Wanita" },
              ] as const
            ).map((opt) => {
              const active = gender === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setGender(opt.value)}
                  style={[
                    styles.segmentBtn,
                    active && {
                      backgroundColor: brand.accent,
                      borderColor: brand.accent,
                    },
                  ]}
                >
                  <ThemedText
                    variant="subhead"
                    style={{
                      color: active ? colors.onTint : colors.label,
                      fontWeight: "600",
                    }}
                  >
                    {opt.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.twoCol}>
          <View style={[styles.field, styles.flexOne]}>
            <ThemedText variant="caption">Usia (tahun)</ThemedText>
            <TextInput
              value={ageText}
              onChangeText={setAgeText}
              keyboardType="numeric"
              style={styles.input}
            />
          </View>
          <View style={[styles.field, styles.flexOne]}>
            <ThemedText variant="caption">Tinggi (cm)</ThemedText>
            <TextInput
              value={heightText}
              onChangeText={setHeightText}
              keyboardType="numeric"
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.twoCol}>
          <View style={[styles.field, styles.flexOne]}>
            <ThemedText variant="caption">Berat Saat Ini (kg)</ThemedText>
            <TextInput
              value={weightText}
              onChangeText={setWeightText}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
          <View style={[styles.field, styles.flexOne]}>
            <ThemedText variant="caption">Target Berat (kg)</ThemedText>
            <TextInput
              value={targetWeightText}
              onChangeText={setTargetWeightText}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
        </View>
      </View>

      {/* Activity */}
      <View style={styles.card}>
        <ThemedText variant="headline">Tingkat Aktivitas</ThemedText>
        <View style={styles.optionList}>
          {ACTIVITY_OPTIONS.map((item) => {
            const active = activityLevel === item.value;
            return (
              <Pressable
                key={item.value}
                onPress={() => setActivityLevel(item.value)}
                style={[
                  styles.optionRow,
                  active && {
                    borderColor: brand.accent,
                    backgroundColor: brand.accentSoft,
                  },
                ]}
              >
                <ThemedText
                  variant="subhead"
                  style={{
                    fontWeight: "600",
                    color: active ? brand.accentText : colors.label,
                  }}
                >
                  {item.label}
                </ThemedText>
                <ThemedText
                  variant="caption"
                  style={active ? { color: brand.accentText } : undefined}
                >
                  {item.description}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Goal */}
      <View style={styles.card}>
        <ThemedText variant="headline">Tujuan</ThemedText>
        <View style={styles.optionList}>
          {GOAL_OPTIONS.map((item) => {
            const active = goal === item.value;
            return (
              <Pressable
                key={item.value}
                onPress={() => setGoal(item.value)}
                style={[
                  styles.optionRow,
                  active && {
                    borderColor: brand.accent,
                    backgroundColor: brand.accentSoft,
                  },
                ]}
              >
                <ThemedText
                  variant="subhead"
                  style={{
                    fontWeight: "600",
                    color: active ? brand.accentText : colors.label,
                  }}
                >
                  {item.label}
                </ThemedText>
                <ThemedText
                  variant="caption"
                  style={active ? { color: brand.accentText } : undefined}
                >
                  {item.description}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {errorText ? (
        <View
          style={[styles.errorBanner, { backgroundColor: brand.dangerSoft }]}
        >
          <ThemedText variant="subhead" style={{ color: brand.danger }}>
            {errorText}
          </ThemedText>
        </View>
      ) : null}

      <Button
        title="Simpan Target Kalori"
        size="lg"
        loading={saving}
        onPress={() => void handleSave()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.systemBackground,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  previewCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    gap: spacing.xs,
  },
  previewMainRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  previewMacros: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  card: {
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.md,
  },
  field: {
    gap: spacing.xs,
  },
  twoCol: {
    flexDirection: "row",
    gap: spacing.sm,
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
  segmentRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  segmentBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.sm,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
  },
  optionList: {
    gap: spacing.sm,
  },
  optionRow: {
    padding: spacing.sm + 4,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    gap: 2,
  },
  errorBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
});
