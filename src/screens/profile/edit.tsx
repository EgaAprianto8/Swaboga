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
import {
  ActivityIllustration,
  GenderIllustration,
  GoalIllustration,
} from "@/components/onboarding-illustrations";
import { PlatformIcon } from "@/components/platform-icon";
import { StickyFooter } from "@/components/sticky-footer";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { radius, spacing } from "@/theme";
import type { ActivityLevel, Gender, GoalType } from "@/types/nutrition";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/utils/haptics";
import { goBackOrHome } from "@/utils/navigation";
import {
  ACTIVITY_OPTIONS,
  calculateNutritionTargets,
  computeBmiSummary,
  GOAL_OPTIONS,
} from "@/utils/nutrition";
import { validateOnboardingStep } from "@/utils/onboarding";

/**
 * Single-page tabular profile editor reached from Profil's top-right pencil icon,
 * keeping the 5-step onboarding wizard strictly for first-time setup.
 */
export function EditProfileScreen() {
  const router = useRouter();
  const { isDark, palette } = useAppTheme();
  const { showToast } = useToast();
  const { profile, saveProfile } = useSwaboga();

  const [name, setName] = useState(profile?.name ?? "");
  const gender: Gender = profile?.gender ?? "male";
  const [ageText, setAgeText] = useState(profile ? String(profile.age) : "");
  const [heightText, setHeightText] = useState(
    profile ? String(profile.heightCm) : ""
  );
  const [weightText, setWeightText] = useState(
    profile ? String(profile.weightKg) : ""
  );
  const [targetWeightText, setTargetWeightText] = useState(
    profile ? String(profile.targetWeightKg) : ""
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile?.activityLevel ?? "moderate"
  );
  const [goal, setGoal] = useState<GoalType>(profile?.goal ?? "maintain");
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const parseNum = (raw: string): number => {
    const cleaned = raw.trim().replace(",", ".");
    return cleaned === "" ? Number.NaN : Number(cleaned);
  };

  const numericDraft = useMemo(
    () => ({
      age: parseNum(ageText),
      heightCm: parseNum(heightText),
      weightKg: parseNum(weightText),
      targetWeightKg: parseNum(targetWeightText),
    }),
    [ageText, heightText, targetWeightText, weightText]
  );

  const livePreview = useMemo(() => {
    const safeAge =
      Number.isFinite(numericDraft.age) && numericDraft.age >= 12
        ? numericDraft.age
        : (profile?.age ?? 25);
    const safeHeight =
      Number.isFinite(numericDraft.heightCm) && numericDraft.heightCm >= 100
        ? numericDraft.heightCm
        : (profile?.heightCm ?? 170);
    const safeWeight =
      Number.isFinite(numericDraft.weightKg) && numericDraft.weightKg >= 30
        ? numericDraft.weightKg
        : (profile?.weightKg ?? 65);
    const safeTarget =
      Number.isFinite(numericDraft.targetWeightKg) &&
      numericDraft.targetWeightKg >= 30
        ? numericDraft.targetWeightKg
        : safeWeight;

    return {
      targets: calculateNutritionTargets({
        name: name.trim() || "Pengguna Kaloop",
        gender,
        age: safeAge,
        heightCm: safeHeight,
        weightKg: safeWeight,
        targetWeightKg: safeTarget,
        activityLevel,
        goal,
      }),
      bmi: computeBmiSummary(safeWeight, safeHeight),
    };
  }, [activityLevel, gender, goal, name, numericDraft, profile]);

  const handleSave = async () => {
    const bodyErr = validateOnboardingStep(1, numericDraft);
    if (bodyErr) {
      setErrorText(bodyErr);
      return;
    }
    const targetErr = validateOnboardingStep(4, numericDraft);
    if (targetErr) {
      setErrorText(targetErr);
      return;
    }

    setErrorText(null);
    setSaving(true);
    try {
      await saveProfile({
        name: name.trim() || "Pengguna Kaloop",
        gender,
        age: numericDraft.age,
        heightCm: numericDraft.heightCm,
        weightKg: numericDraft.weightKg,
        targetWeightKg: numericDraft.targetWeightKg,
        activityLevel,
        goal,
      });
      triggerSuccessHaptic();
      showToast("Profil diri berhasil diperbarui.", "success");
      goBackOrHome(router);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan perubahan."
      );
    } finally {
      setSaving(false);
    }
  };

  const cardSurfaceStyle = {
    backgroundColor: palette.surface,
    borderColor: palette.border,
  };
  const inputSurfaceStyle = {
    backgroundColor: palette.surfaceElevated,
    borderColor: palette.border,
    color: palette.text,
  };

  const maleColor = isDark ? "#60A5FA" : "#2563EB";
  const femaleColor = isDark ? "#F472B6" : "#DB2777";

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      <SubScreenHeader
        title="Edit Profil Diri"
        subtitle="Ubah data tubuh, aktivitas & target dalam satu form"
      />

      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
      >
        {/* Tabular Personal Data Card */}
        <View style={[styles.card, cardSurfaceStyle]}>
          <ThemedText variant="headline">Data Pribadi</ThemedText>

          <View style={[styles.tableRow, { borderBottomColor: palette.separator }]}>
            <ThemedText variant="subhead" style={styles.tableLabel}>
              Nama
            </ThemedText>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Nama Anda"
              placeholderTextColor={palette.textSubtle}
              textAlign="right"
              style={[styles.tableInput, inputSurfaceStyle]}
            />
          </View>

          <View style={[styles.tableRow, { borderBottomColor: palette.separator }]}>
            <ThemedText variant="subhead" style={styles.tableLabel}>
              Jenis Kelamin
            </ThemedText>
            <View
              style={[
                styles.genderLockedBadge,
                {
                  backgroundColor:
                    gender === "male"
                      ? isDark
                        ? "rgba(59, 130, 246, 0.16)"
                        : "rgba(37, 99, 235, 0.09)"
                      : isDark
                        ? "rgba(236, 72, 153, 0.16)"
                        : "rgba(219, 39, 119, 0.09)",
                  borderColor: gender === "male" ? maleColor : femaleColor,
                },
              ]}
            >
              <GenderIllustration
                gender={gender}
                active
                accentColor={gender === "male" ? maleColor : femaleColor}
                size={18}
              />
              <ThemedText
                variant="caption"
                style={{
                  fontWeight: "700",
                  color: gender === "male" ? maleColor : femaleColor,
                }}
              >
                {gender === "male" ? "Pria" : "Wanita"}
              </ThemedText>
              <PlatformIcon
                sf="lock.fill"
                material="lock"
                size={12}
                color={palette.textMuted}
              />
            </View>
          </View>

          <TabularMetricRow
            label="Usia (thn)"
            value={ageText}
            onChangeText={(t) => {
              setAgeText(t);
              if (errorText) setErrorText(null);
            }}
            keyboardType="numeric"
            borderBottomColor={palette.separator}
            inputStyle={inputSurfaceStyle}
          />
          <TabularMetricRow
            label="Tinggi Badan (cm)"
            value={heightText}
            onChangeText={(t) => {
              setHeightText(t);
              if (errorText) setErrorText(null);
            }}
            keyboardType="numeric"
            borderBottomColor={palette.separator}
            inputStyle={inputSurfaceStyle}
          />
          <TabularMetricRow
            label="Berat Sekarang (kg)"
            value={weightText}
            onChangeText={(t) => {
              setWeightText(t);
              if (errorText) setErrorText(null);
            }}
            keyboardType="decimal-pad"
            borderBottomColor={palette.separator}
            inputStyle={inputSurfaceStyle}
          />
          <TabularMetricRow
            label="Target Berat (kg)"
            value={targetWeightText}
            onChangeText={(t) => {
              setTargetWeightText(t);
              if (errorText) setErrorText(null);
            }}
            keyboardType="decimal-pad"
            inputStyle={inputSurfaceStyle}
            last
          />
        </View>

        {/* Activity Table Selection */}
        <View style={[styles.card, cardSurfaceStyle]}>
          <ThemedText variant="headline">Tingkat Aktivitas</ThemedText>
          <View style={styles.optionList}>
            {ACTIVITY_OPTIONS.map((item) => {
              const active = activityLevel === item.value;
              return (
                <Pressable
                  key={item.value}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setActivityLevel(item.value);
                  }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    {
                      backgroundColor: active
                        ? palette.accentSoft
                        : palette.surfaceElevated,
                      borderColor: active ? palette.accent : palette.border,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <ActivityIllustration
                    level={item.value}
                    active={active}
                    size={26}
                  />
                  <View style={styles.flexOne}>
                    <ThemedText
                      variant="subhead"
                      style={{
                        fontWeight: "700",
                        color: active ? palette.accentText : palette.text,
                      }}
                    >
                      {item.label}
                    </ThemedText>
                    <ThemedText variant="caption">{item.description}</ThemedText>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Goal Selection */}
        <View style={[styles.card, cardSurfaceStyle]}>
          <ThemedText variant="headline">Tujuan</ThemedText>
          <View style={styles.optionList}>
            {GOAL_OPTIONS.map((item) => {
              const active = goal === item.value;
              return (
                <Pressable
                  key={item.value}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setGoal(item.value);
                  }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    {
                      backgroundColor: active
                        ? palette.accentSoft
                        : palette.surfaceElevated,
                      borderColor: active ? palette.accent : palette.border,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <GoalIllustration goal={item.value} active={active} size={26} />
                  <View style={styles.flexOne}>
                    <ThemedText
                      variant="subhead"
                      style={{
                        fontWeight: "700",
                        color: active ? palette.accentText : palette.text,
                      }}
                    >
                      {item.label}
                    </ThemedText>
                    <ThemedText variant="caption">{item.description}</ThemedText>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Live Calculation Table Preview */}
        <View style={[styles.card, cardSurfaceStyle]}>
          <View style={styles.rowBetween}>
            <ThemedText variant="headline">Estimasi Target Baru</ThemedText>
            <ThemedText
              variant="caption"
              style={[styles.tabularNum, { color: palette.protein, fontWeight: "700" }]}
            >
              IMT {livePreview.bmi.bmi} ({livePreview.bmi.label})
            </ThemedText>
          </View>
          <View style={styles.previewTable}>
            <PreviewCell
              label="Kalori"
              value={`${livePreview.targets.dailyCalories} kkal`}
              color={palette.streak}
            />
            <PreviewCell
              label="Protein"
              value={`${livePreview.targets.targetProteinG} g`}
              color={palette.protein}
            />
            <PreviewCell
              label="Karbo"
              value={`${livePreview.targets.targetCarbsG} g`}
              color={palette.carbs}
            />
            <PreviewCell
              label="Lemak"
              value={`${livePreview.targets.targetFatG} g`}
              color={palette.fat}
            />
          </View>
        </View>

        {errorText ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: palette.dangerSoft,
                borderColor: palette.danger,
              },
            ]}
          >
            <ThemedText variant="subhead" style={{ color: palette.danger }}>
              {errorText}
            </ThemedText>
          </View>
        ) : null}
      </ScrollView>

      <StickyFooter>
        <Button
          title="Simpan Perubahan"
          size="lg"
          loading={saving}
          onPress={() => void handleSave()}
        />
      </StickyFooter>
    </View>
  );
}

function TabularMetricRow({
  label,
  value,
  onChangeText,
  keyboardType,
  borderBottomColor,
  inputStyle,
  last = false,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  keyboardType: "numeric" | "decimal-pad";
  borderBottomColor?: string;
  inputStyle: object;
  last?: boolean;
}) {
  return (
    <View
      style={[
        styles.tableRow,
        !last && borderBottomColor
          ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor }
          : styles.tableRowNoBorder,
      ]}
    >
      <ThemedText variant="subhead" style={styles.tableLabel}>
        {label}
      </ThemedText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        textAlign="right"
        style={[styles.tableNumberInput, styles.tabularNum, inputStyle]}
      />
    </View>
  );
}

function PreviewCell({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[
        styles.previewCell,
        {
          backgroundColor: palette.surfaceElevated,
          borderColor: palette.border,
        },
      ]}
    >
      <ThemedText variant="caption">{label}</ThemedText>
      <ThemedText
        variant="subhead"
        style={[styles.tabularNum, { fontWeight: "700", color }]}
      >
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  flexOne: {
    flex: 1,
  },
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm + 2,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.xs + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  tableRowNoBorder: {
    borderBottomWidth: 0,
  },
  tableLabel: {
    fontWeight: "600",
  },
  tableInput: {
    minWidth: 165,
    maxWidth: 210,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 7,
    fontSize: 15,
  },
  tableNumberInput: {
    minWidth: 92,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 7,
    fontSize: 16,
    fontWeight: "600",
  },
  genderLockedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
  },
  optionList: {
    gap: spacing.xs + 2,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm + 2,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  previewTable: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs + 2,
  },
  previewCell: {
    flexGrow: 1,
    minWidth: "46%",
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.sm,
    gap: 2,
  },
  errorBanner: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  pressed: {
    opacity: 0.76,
  },
});
