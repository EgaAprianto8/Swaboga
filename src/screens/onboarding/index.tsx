import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import {
  ActivityIllustration,
  GenderIllustration,
  GoalIllustration,
  MacroTargetDialSvg,
} from "@/components/onboarding-illustrations";
import { PlatformIcon } from "@/components/platform-icon";
import { StickyFooter } from "@/components/sticky-footer";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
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
import {
  ONBOARDING_STEPS,
  validateOnboardingStep,
} from "@/utils/onboarding";

/**
 * Clean, modern multi-step Onboarding & Profile flow:
 * Gender -> Body Data (centered manual inputs) -> Activity -> Goal -> Target Weight -> Fade-in Plan Reveal.
 */
export function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isDark, palette, toggleTheme } = useAppTheme();
  const { profile, saveProfile } = useSwaboga();
  const initialHasProfile = useRef(Boolean(profile)).current;

  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile?.name ?? "");
  const [gender, setGender] = useState<Gender>(profile?.gender ?? "male");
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
    profile?.activityLevel ?? "light"
  );
  const [goal, setGoal] = useState<GoalType>(profile?.goal ?? "maintain");
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Smooth fade-in + lift animation across steps and dedicated Step 5 Reveal.
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const isReveal = step === ONBOARDING_STEPS.length - 1;
    fadeAnim.setValue(isReveal ? 0 : 0.45);
    slideAnim.setValue(isReveal ? 18 : 8);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: isReveal ? 520 : 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: isReveal ? 520 : 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();
  }, [fadeAnim, slideAnim, step]);

  const parseOptionalNumber = (raw: string): number => {
    const cleaned = raw.trim().replace(",", ".");
    return cleaned === "" ? Number.NaN : Number(cleaned);
  };

  const numericDraft = useMemo(() => {
    const age = parseOptionalNumber(ageText);
    const heightCm = parseOptionalNumber(heightText);
    const weightKg = parseOptionalNumber(weightText);
    const targetWeightKg = parseOptionalNumber(targetWeightText);
    return { age, heightCm, weightKg, targetWeightKg };
  }, [ageText, heightText, targetWeightText, weightText]);

  const parsedInput = useMemo(
    () => ({
      name: name.trim() || "Pengguna Kaloop",
      gender,
      age:
        Number.isFinite(numericDraft.age) && numericDraft.age > 0
          ? numericDraft.age
          : 22,
      heightCm:
        Number.isFinite(numericDraft.heightCm) && numericDraft.heightCm > 0
          ? numericDraft.heightCm
          : 170,
      weightKg:
        Number.isFinite(numericDraft.weightKg) && numericDraft.weightKg > 0
          ? numericDraft.weightKg
          : 65,
      targetWeightKg:
        Number.isFinite(numericDraft.targetWeightKg) &&
        numericDraft.targetWeightKg > 0
          ? numericDraft.targetWeightKg
          : 65,
      activityLevel,
      goal,
    }),
    [activityLevel, gender, goal, name, numericDraft]
  );

  const preview = useMemo(
    () => calculateNutritionTargets(parsedInput),
    [parsedInput]
  );

  const bmiPreview = useMemo(
    () => computeBmiSummary(parsedInput.weightKg, parsedInput.heightCm),
    [parsedInput.heightCm, parsedInput.weightKg]
  );

  const handleBack = () => {
    triggerSelectionHaptic();
    setErrorText(null);
    if (step > 0) {
      setStep((s) => s - 1);
      return;
    }
    if (initialHasProfile || profile) {
      goBackOrHome(router);
    }
  };

  // Android's back button returns to the previous step instead of closing the app.
  useEffect(() => {
    if (step === 0) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setErrorText(null);
      setStep((s) => Math.max(0, s - 1));
      return true;
    });
    return () => sub.remove();
  }, [step]);

  const handleNextStep = () => {
    const validationError = validateOnboardingStep(step, numericDraft);
    if (validationError) {
      setErrorText(validationError);
      return;
    }
    triggerSelectionHaptic();
    setErrorText(null);
    setStep((s) => Math.min(ONBOARDING_STEPS.length - 1, s + 1));
  };

  const handleSelectGoal = (nextGoal: GoalType) => {
    triggerSelectionHaptic();
    setGoal(nextGoal);
  };

  const handleSave = async () => {
    const bodyErr = validateOnboardingStep(1, numericDraft);
    if (bodyErr) {
      setErrorText(bodyErr);
      setStep(1);
      return;
    }
    const targetErr = validateOnboardingStep(4, numericDraft);
    if (targetErr) {
      setErrorText(targetErr);
      setStep(4);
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
      if (initialHasProfile) {
        goBackOrHome(router);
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

  const isRevealStep = step === ONBOARDING_STEPS.length - 1;
  const canGoBack = step > 0 || initialHasProfile || Boolean(profile);
  const progressRatio = (step + 1) / ONBOARDING_STEPS.length;
  const hasValidBodyForBmi =
    Number.isFinite(numericDraft.heightCm) &&
    numericDraft.heightCm >= 100 &&
    Number.isFinite(numericDraft.weightKg) &&
    numericDraft.weightKg >= 30;
  const hasValidTarget =
    Number.isFinite(numericDraft.targetWeightKg) &&
    numericDraft.targetWeightKg >= 30;
  const weightDelta =
    Math.round((parsedInput.targetWeightKg - parsedInput.weightKg) * 10) / 10;
  const deltaText = !hasValidTarget
    ? Number.isFinite(numericDraft.weightKg) && numericDraft.weightKg > 0
      ? `Berat saat ini: ${numericDraft.weightKg} kg`
      : "Masukkan target berat badan Anda"
    : weightDelta === 0
      ? `Menjaga di ${parsedInput.weightKg} kg`
      : weightDelta < 0
        ? `Turun ${Math.abs(weightDelta)} kg dari berat saat ini`
        : `Naik ${weightDelta} kg dari berat saat ini`;

  const goalBadgeText =
    goal === "lose"
      ? "Defisit Sehat"
      : goal === "gain"
        ? "Surplus Terukur"
        : "Keseimbangan Harian";

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      {/* Minimalist Progress Header */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, spacing.sm) + spacing.xs },
        ]}
      >
        <View style={styles.topRow}>
          {canGoBack ? (
            <Pressable
              accessibilityLabel="Kembali"
              hitSlop={8}
              onPress={handleBack}
              style={({ pressed }) => [
                styles.iconBtn,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <PlatformIcon
                sf="chevron.left"
                material="arrow-back"
                size={18}
                color={palette.text}
              />
            </Pressable>
          ) : (
            <View style={styles.iconBtnSpacer} />
          )}

          <ThemedText
            variant="caption"
            style={[styles.tabularNum, { fontWeight: "600" }]}
          >
            {isRevealStep
              ? "Ringkasan"
              : `${step + 1} / ${ONBOARDING_STEPS.length - 1}`}
          </ThemedText>

          <Pressable
            accessibilityLabel={
              isDark ? "Ubah ke Light Mode" : "Ubah ke Night Mode"
            }
            hitSlop={8}
            onPress={() => {
              triggerSelectionHaptic();
              toggleTheme();
            }}
            style={({ pressed }) => [
              styles.iconBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
              pressed && styles.pressed,
            ]}
          >
            <PlatformIcon
              sf={isDark ? "sun.max.fill" : "moon.fill"}
              material={isDark ? "light-mode" : "dark-mode"}
              size={17}
              color={palette.text}
            />
          </Pressable>
        </View>

        <View style={[styles.progressTrack, { backgroundColor: palette.track }]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: palette.accent,
                width: `${Math.round(progressRatio * 100)}%`,
              },
            ]}
          />
        </View>
      </View>

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        style={styles.flexOne}
        contentContainerStyle={[
          styles.container,
          isRevealStep && styles.revealScrollContainer,
        ]}
      >
        <Animated.View
          style={{
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }}
        >
          {step === 0 ? (
            <View style={styles.stepBody}>
              <ThemedText variant="largeTitle" style={styles.stepTitle}>
                Pilih jenis kelamin
              </ThemedText>

              <View style={styles.genderGrid}>
                {(
                  [
                    {
                      value: "male",
                      label: "Pria",
                      color: isDark ? "#60A5FA" : "#2563EB",
                      softBg: isDark
                        ? "rgba(59, 130, 246, 0.16)"
                        : "rgba(37, 99, 235, 0.08)",
                    },
                    {
                      value: "female",
                      label: "Wanita",
                      color: isDark ? "#F472B6" : "#DB2777",
                      softBg: isDark
                        ? "rgba(236, 72, 153, 0.16)"
                        : "rgba(219, 39, 119, 0.08)",
                    },
                  ] as const
                ).map((opt) => {
                  const active = gender === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setGender(opt.value);
                      }}
                      style={({ pressed }) => [
                        styles.genderTile,
                        {
                          backgroundColor: active
                            ? opt.softBg
                            : palette.surface,
                          borderColor: active ? opt.color : palette.border,
                        },
                        active && styles.genderTileActive,
                        pressed && styles.genderPressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.genderCheckDot,
                          {
                            borderColor: active ? opt.color : palette.border,
                            backgroundColor: active ? opt.color : "transparent",
                          },
                        ]}
                      >
                        {active ? (
                          <PlatformIcon
                            sf="checkmark"
                            material="check"
                            size={12}
                            color="#FFFFFF"
                          />
                        ) : null}
                      </View>
                      <GenderIllustration
                        gender={opt.value}
                        active={active}
                        accentColor={opt.color}
                        size={64}
                      />
                      <ThemedText
                        variant="headline"
                        style={{
                          color: active ? opt.color : palette.text,
                          fontWeight: active ? "700" : "600",
                        }}
                      >
                        {opt.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {step === 1 ? (
            <View style={styles.stepBody}>
              <ThemedText variant="largeTitle" style={styles.stepTitle}>
                Data diri Anda
              </ThemedText>

              <View
                style={[
                  styles.cleanFieldCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor:
                      focusedField === "name" ? palette.accent : palette.border,
                  },
                ]}
              >
                <ThemedText variant="caption" style={styles.centeredLabel}>
                  Nama
                </ThemedText>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  onFocus={() => setFocusedField("name")}
                  onBlur={() => setFocusedField(null)}
                  placeholder="Masukkan nama"
                  placeholderTextColor={palette.textSubtle}
                  textAlign="center"
                  style={[styles.nameInput, { color: palette.text }]}
                />
              </View>

              <View style={styles.threeColRow}>
                <CenteredNumericBox
                  label="Usia"
                  unit="thn"
                  value={ageText}
                  focused={focusedField === "age"}
                  onFocus={() => setFocusedField("age")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(txt) => {
                    setAgeText(txt);
                    if (errorText) setErrorText(null);
                  }}
                  keyboardType="numeric"
                />
                <CenteredNumericBox
                  label="Tinggi"
                  unit="cm"
                  value={heightText}
                  focused={focusedField === "height"}
                  onFocus={() => setFocusedField("height")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(txt) => {
                    setHeightText(txt);
                    if (errorText) setErrorText(null);
                  }}
                  keyboardType="numeric"
                />
                <CenteredNumericBox
                  label="Berat"
                  unit="kg"
                  value={weightText}
                  focused={focusedField === "weight"}
                  onFocus={() => setFocusedField("weight")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(txt) => {
                    setWeightText(txt);
                    if (errorText) setErrorText(null);
                  }}
                  keyboardType="decimal-pad"
                />
              </View>

              <ThemedText
                variant="caption"
                style={[styles.centeredMeta, styles.tabularNum]}
              >
                {hasValidBodyForBmi
                  ? `IMT saat ini: ${bmiPreview.bmi} (${bmiPreview.label})`
                  : "Isi tinggi dan berat badan untuk menghitung IMT"}
              </ThemedText>
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.stepBody}>
              <ThemedText variant="largeTitle" style={styles.stepTitle}>
                Tingkat aktivitas
              </ThemedText>

              <View style={styles.optionStack}>
                {ACTIVITY_OPTIONS.map((item) => {
                  const active = activityLevel === item.value;
                  return (
                    <Pressable
                      key={item.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setActivityLevel(item.value);
                      }}
                      style={({ pressed }) => [
                        styles.cleanOptionRow,
                        {
                          backgroundColor: active
                            ? palette.accentSoft
                            : palette.surface,
                          borderColor: active
                            ? palette.accent
                            : palette.border,
                        },
                        pressed && styles.pressed,
                      ]}
                    >
                      <ActivityIllustration
                        level={item.value}
                        active={active}
                        size={34}
                      />
                      <View style={styles.flexOne}>
                        <ThemedText
                          variant="headline"
                          style={{
                            color: active ? palette.accentText : palette.text,
                          }}
                        >
                          {item.label}
                        </ThemedText>
                        <ThemedText
                          variant="caption"
                          style={
                            active ? { color: palette.accentText } : undefined
                          }
                        >
                          {item.description}
                        </ThemedText>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {step === 3 ? (
            <View style={styles.stepBody}>
              <ThemedText variant="largeTitle" style={styles.stepTitle}>
                Tujuan utama
              </ThemedText>

              <View style={styles.optionStack}>
                {GOAL_OPTIONS.map((item) => {
                  const active = goal === item.value;
                  return (
                    <Pressable
                      key={item.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => handleSelectGoal(item.value)}
                      style={({ pressed }) => [
                        styles.cleanOptionRow,
                        {
                          backgroundColor: active
                            ? palette.accentSoft
                            : palette.surface,
                          borderColor: active
                            ? palette.accent
                            : palette.border,
                        },
                        pressed && styles.pressed,
                      ]}
                    >
                      <GoalIllustration
                        goal={item.value}
                        active={active}
                        size={36}
                      />
                      <View style={styles.flexOne}>
                        <ThemedText
                          variant="headline"
                          style={{
                            color: active ? palette.accentText : palette.text,
                          }}
                        >
                          {item.label}
                        </ThemedText>
                        <ThemedText
                          variant="caption"
                          style={
                            active ? { color: palette.accentText } : undefined
                          }
                        >
                          {item.description}
                        </ThemedText>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {step === 4 ? (
            <View style={styles.stepBody}>
              <ThemedText variant="largeTitle" style={styles.stepTitle}>
                Target berat badan
              </ThemedText>

              <View
                style={[
                  styles.targetCenterCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor:
                      focusedField === "target"
                        ? palette.accent
                        : palette.border,
                  },
                ]}
              >
                <TextInput
                  value={targetWeightText}
                  onChangeText={(txt) => {
                    setTargetWeightText(txt);
                    if (errorText) setErrorText(null);
                  }}
                  onFocus={() => setFocusedField("target")}
                  onBlur={() => setFocusedField(null)}
                  keyboardType="decimal-pad"
                  textAlign="center"
                  placeholderTextColor={palette.textSubtle}
                  style={[
                    styles.targetHeroInput,
                    styles.tabularNum,
                    { color: palette.text },
                  ]}
                />
                <ThemedText variant="subhead" style={{ fontWeight: "600" }}>
                  kilogram (kg)
                </ThemedText>
              </View>

              <ThemedText variant="caption" style={styles.centeredMeta}>
                {deltaText}
              </ThemedText>
            </View>
          ) : null}

          {step === 5 ? (
            <View style={styles.revealStage}>
              <View style={styles.revealHeadlineBlock}>
                <ThemedText
                  variant="caption"
                  style={{
                    color: palette.accentText,
                    fontWeight: "700",
                    letterSpacing: 0.6,
                  }}
                >
                  {goalBadgeText.toUpperCase()}
                </ThemedText>
                <ThemedText variant="largeTitle" style={styles.revealTitle}>
                  {name.trim()
                    ? `Rencana siap untuk ${name.trim()}`
                    : "Rencana harian Anda siap"}
                </ThemedText>
                <ThemedText variant="subhead" style={styles.centeredMeta}>
                  Mulai ritme makan seimbang dengan takaran yang jelas setiap
                  hari.
                </ThemedText>
              </View>

              <MacroTargetDialSvg
                dailyCalories={preview.dailyCalories}
                proteinG={preview.targetProteinG}
                carbsG={preview.targetCarbsG}
                fatG={preview.targetFatG}
                size={206}
              />

              <View style={styles.revealMacrosRow}>
                <View style={styles.revealMacroCol}>
                  <View
                    style={[
                      styles.macroDot,
                      { backgroundColor: palette.protein },
                    ]}
                  />
                  <ThemedText
                    variant="title"
                    style={[styles.tabularNum, { fontWeight: "700" }]}
                  >
                    {preview.targetProteinG}g
                  </ThemedText>
                  <ThemedText variant="caption">Protein</ThemedText>
                </View>

                <View style={styles.revealMacroCol}>
                  <View
                    style={[
                      styles.macroDot,
                      { backgroundColor: palette.carbs },
                    ]}
                  />
                  <ThemedText
                    variant="title"
                    style={[styles.tabularNum, { fontWeight: "700" }]}
                  >
                    {preview.targetCarbsG}g
                  </ThemedText>
                  <ThemedText variant="caption">Karbo</ThemedText>
                </View>

                <View style={styles.revealMacroCol}>
                  <View
                    style={[styles.macroDot, { backgroundColor: palette.fat }]}
                  />
                  <ThemedText
                    variant="title"
                    style={[styles.tabularNum, { fontWeight: "700" }]}
                  >
                    {preview.targetFatG}g
                  </ThemedText>
                  <ThemedText variant="caption">Lemak</ThemedText>
                </View>
              </View>

              <ThemedText
                variant="caption"
                style={[styles.centeredMeta, styles.tabularNum]}
              >
                Air {preview.dailyWaterMl} ml/hari · BMR {preview.bmr} · TDEE{" "}
                {preview.tdee}
              </ThemedText>
            </View>
          ) : null}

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
        </Animated.View>
      </ScrollView>

      <StickyFooter>
        {!isRevealStep ? (
          <Button title="Lanjut" size="lg" onPress={handleNextStep} />
        ) : (
          <Button
            title={
              initialHasProfile
                ? "Simpan Target Baru"
                : "Mulai Perjalanan Sehat"
            }
            size="lg"
            loading={saving}
            onPress={() => void handleSave()}
          />
        )}
      </StickyFooter>
    </View>
  );
}

function CenteredNumericBox({
  label,
  unit,
  value,
  focused,
  onFocus,
  onBlur,
  onChangeText,
  keyboardType,
}: {
  label: string;
  unit: string;
  value: string;
  focused: boolean;
  onFocus: () => void;
  onBlur: () => void;
  onChangeText: (text: string) => void;
  keyboardType: "numeric" | "decimal-pad";
}) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        styles.numCard,
        {
          backgroundColor: palette.surface,
          borderColor: focused ? palette.accent : palette.border,
        },
      ]}
    >
      <ThemedText variant="caption" style={styles.centeredLabel}>
        {label}
      </ThemedText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        onBlur={onBlur}
        keyboardType={keyboardType}
        textAlign="center"
        style={[
          styles.centeredNumInput,
          styles.tabularNum,
          { color: palette.text },
        ]}
      />
      <ThemedText variant="caption" style={styles.centeredLabel}>
        {unit}
      </ThemedText>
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
  topBar: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm + 2,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnSpacer: {
    width: 36,
    height: 36,
  },
  progressTrack: {
    height: 4,
    borderRadius: radius.full,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: radius.full,
  },
  container: {
    padding: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  revealScrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
  },
  stepBody: {
    gap: spacing.lg,
  },
  stepTitle: {
    textAlign: "center",
  },
  genderGrid: {
    flexDirection: "row",
    gap: spacing.md,
  },
  genderTile: {
    flex: 1,
    position: "relative",
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1.5,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  genderTileActive: {
    transform: [{ scale: 1.02 }],
  },
  genderPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  genderCheckDot: {
    position: "absolute",
    top: spacing.sm + 2,
    right: spacing.sm + 2,
    width: 20,
    height: 20,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  cleanFieldCard: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1.5,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    gap: 4,
  },
  centeredLabel: {
    textAlign: "center",
  },
  nameInput: {
    fontSize: 19,
    fontWeight: "600",
    paddingVertical: 4,
    textAlign: "center",
  },
  threeColRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  numCard: {
    flex: 1,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1.5,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    alignItems: "center",
    gap: 4,
  },
  centeredNumInput: {
    width: "100%",
    fontSize: 26,
    fontWeight: "700",
    paddingVertical: 2,
    textAlign: "center",
  },
  centeredMeta: {
    textAlign: "center",
  },
  optionStack: {
    gap: spacing.sm + 2,
  },
  cleanOptionRow: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1.5,
    padding: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  targetCenterCard: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1.5,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    gap: spacing.xs,
  },
  targetHeroInput: {
    width: "100%",
    fontSize: 44,
    fontWeight: "800",
    paddingVertical: 4,
    textAlign: "center",
  },
  revealStage: {
    alignItems: "center",
    gap: spacing.lg + 4,
    paddingVertical: spacing.md,
  },
  revealHeadlineBlock: {
    alignItems: "center",
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.sm,
  },
  revealTitle: {
    textAlign: "center",
  },
  revealMacrosRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingTop: spacing.xs,
  },
  revealMacroCol: {
    alignItems: "center",
    gap: 3,
  },
  macroDot: {
    width: 18,
    height: 4,
    borderRadius: radius.full,
    marginBottom: 2,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  errorBanner: {
    marginTop: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.sm + 4,
  },
  pressed: {
    opacity: 0.78,
  },
});
