import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ErrorNote, IconButton, TextLink } from "@/components/controls";
import {
  ChoiceList,
  StepperRow,
  TargetCard,
} from "@/components/form-controls";
import { GoalPaceList } from "@/components/goal-pace-list";
import { StickyFooter } from "@/components/sticky-footer";
import { Field } from "@/components/themed-input";
import { ThemedText } from "@/components/themed-text";
import { useCloudBackup } from "@/hooks/use-cloud-backup";
import { useGoalForm } from "@/hooks/use-goal-form";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { BackupInvite } from "@/screens/onboarding/backup-invite";
import { CLOUD_BACKUP_SUPPORTED } from "@/services/cloud-backup";
import type { ActivityLevel, Gender, GoalPace } from "@/types/nutrition";
import { triggerSelectionHaptic, triggerSuccessHaptic } from "@/utils/haptics";
import { goBackOrHome } from "@/utils/navigation";
import { formatDecimal, formatNumber, parseDecimalInput } from "@/utils/number";
import {
  ACTIVITY_OPTIONS,
  calculateNutritionTargets,
  computeBmiSummary,
  DEFAULT_GOAL_PACE,
  GOAL_OPTIONS,
} from "@/utils/nutrition";
import {
  ONBOARDING_STEP_COUNT,
  validateOnboardingStep,
} from "@/utils/onboarding";

const GENDERS = [
  { value: "male", label: "Pria" },
  { value: "female", label: "Wanita" },
] as const;
const LAST_STEP = ONBOARDING_STEP_COUNT - 1;

/** First-time setup: gender, body, activity, goal, target weight, daily target. */
export function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const { profile, saveProfile } = useSwaboga();
  const { email } = useCloudBackup();
  const initialHasProfile = useRef(Boolean(profile)).current;
  const scrollRef = useRef<ScrollViewInstance>(null);

  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile?.name ?? "");
  const [gender, setGender] = useState<Gender>(profile?.gender ?? "male");
  const [age, setAge] = useState(profile ? formatDecimal(profile.age) : "");
  const [height, setHeight] = useState(
    profile ? formatDecimal(profile.heightCm) : ""
  );
  const [weight, setWeight] = useState(
    profile ? formatDecimal(profile.weightKg) : ""
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile?.activityLevel ?? "light"
  );
  const [goalPace, setGoalPace] = useState<GoalPace>(
    profile?.goalPace ?? DEFAULT_GOAL_PACE
  );
  const [saving, setSaving] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const weightKg = parseDecimalInput(weight);
  const { goal, targetText, setGoal, setTargetText } = useGoalForm(
    profile,
    weightKg
  );
  const input = {
    name: name.trim() || "Pengguna Kaloop",
    gender,
    age: parseDecimalInput(age),
    heightCm: parseDecimalInput(height),
    weightKg,
    targetWeightKg: parseDecimalInput(targetText),
    activityLevel,
    goal,
    goalPace,
    calorieAdjustment: 0,
  };
  const bodyIsValid = validateOnboardingStep(1, input) === null;
  const bmi = bodyIsValid
    ? computeBmiSummary(input.weightKg, input.heightCm)
    : null;

  const goToStep = (next: number) => {
    setErrorText(null);
    setStep(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  // Android's back button returns to the previous step instead of closing the app.
  useEffect(() => {
    if (step === 0 || inviting) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setErrorText(null);
        setStep((current) => Math.max(0, current - 1));
        return true;
      }
    );
    return () => subscription.remove();
  }, [inviting, step]);

  const typed = (setValue: (text: string) => void) => (text: string) => {
    setErrorText(null);
    setValue(text);
  };

  const handleNext = () => {
    const problem = validateOnboardingStep(step, input);
    if (problem) {
      setErrorText(problem);
      return;
    }
    triggerSelectionHaptic();
    goToStep(step + 1);
  };

  const handleSave = async () => {
    setErrorText(null);
    setSaving(true);
    try {
      await saveProfile(input);
      triggerSuccessHaptic();
      if (initialHasProfile) {
        goBackOrHome(router);
      } else if (CLOUD_BACKUP_SUPPORTED && email === null) {
        setInviting(true);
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

  const canGoBack = step > 0 || initialHasProfile;
  const targets = step === LAST_STEP ? calculateNutritionTargets(input) : null;

  const steps: { title: string; content: ReactNode }[] = [
    {
      title: "Halo, kenalan dulu.",
      content: (
        <>
          <ThemedText style={{ color: palette.textMuted }}>
            Jenis kelamin dipakai untuk menghitung kebutuhan energi Anda.
          </ThemedText>
          <ChoiceList
            options={GENDERS}
            value={gender}
            onChange={setGender}
            minHeight={96}
          />
          {CLOUD_BACKUP_SUPPORTED && !initialHasProfile ? (
            <TextLink
              title="Punya cadangan? Masuk dengan Google"
              onPress={() => router.push("/account")}
            />
          ) : null}
        </>
      ),
    },
    {
      title: "Data tubuh Anda",
      content: (
        <>
          <View style={styles.row}>
            <Field
              label="Nama"
              placeholder="Boleh dikosongkan"
              value={name}
              onChangeText={setName}
            />
          </View>
          <View>
            <StepperRow
              label="Usia"
              unit="thn"
              value={age}
              onChangeText={typed(setAge)}
              step={1}
              min={12}
              max={100}
              startAt={25}
            />
            <StepperRow
              label="Tinggi"
              unit="cm"
              value={height}
              onChangeText={typed(setHeight)}
              step={1}
              min={100}
              max={240}
              startAt={165}
            />
            <StepperRow
              label="Berat"
              unit="kg"
              value={weight}
              onChangeText={typed(setWeight)}
              step={0.5}
              min={30}
              max={250}
              startAt={60}
            />
          </View>
          {bmi ? (
            <ThemedText variant="subhead">
              IMT {formatNumber(bmi.bmi, 1)}, {bmi.label.toLowerCase()}
            </ThemedText>
          ) : null}
        </>
      ),
    },
    {
      title: "Seberapa aktif Anda?",
      content: (
        <ChoiceList
          options={ACTIVITY_OPTIONS}
          value={activityLevel}
          onChange={setActivityLevel}
          minHeight={70}
        />
      ),
    },
    {
      title: "Apa tujuan Anda?",
      content: (
        <ChoiceList
          options={GOAL_OPTIONS}
          value={goal}
          onChange={setGoal}
          minHeight={86}
        />
      ),
    },
    {
      title: "Berat yang ingin dicapai",
      content: (
        <>
          <StepperRow
            label="Target berat"
            unit="kg"
            value={targetText}
            onChangeText={typed(setTargetText)}
            step={0.5}
            min={30}
            max={250}
            startAt={60}
          />
          <ThemedText variant="subhead">
            Sekarang {formatNumber(input.weightKg, 1)} kg
          </ThemedText>
          {bodyIsValid && validateOnboardingStep(4, input) === null ? (
            <GoalPaceList input={input} onChange={setGoalPace} />
          ) : null}
        </>
      ),
    },
    {
      title: "Target Anda sudah siap.",
      content: targets ? (
        <>
          <Image
            accessible={false}
            source={require("../../../assets/foods/piring.png")}
            style={styles.plate}
          />
          <TargetCard targets={targets} />
          <ThemedText variant="subhead">
            Air minum {formatNumber(targets.dailyWaterMl)} ml. BMR{" "}
            {formatNumber(targets.bmr)}, TDEE {formatNumber(targets.tdee)} kkal.
          </ThemedText>
        </>
      ) : null,
    },
  ];

  if (inviting) return <BackupInvite />;

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <IconButton
          icon="back"
          label="Kembali"
          iconSize={24}
          disabled={!canGoBack}
          onPress={() =>
            step > 0 ? goToStep(step - 1) : goBackOrHome(router)
          }
        />
        <View
          accessible
          accessibilityLabel={`Langkah ${step + 1} dari ${ONBOARDING_STEP_COUNT}`}
          style={styles.progress}
        >
          {steps.map((item, index) => (
            <View
              key={item.title}
              style={[
                styles.progressPart,
                {
                  backgroundColor:
                    index <= step ? palette.accent : palette.track,
                },
              ]}
            />
          ))}
        </View>
      </View>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
      >
        <ThemedText variant="largeTitle" accessibilityRole="header">
          {steps[step].title}
        </ThemedText>
        {steps[step].content}
        {errorText ? <ErrorNote message={errorText} /> : null}
      </ScrollView>
      <StickyFooter>
        {step === LAST_STEP ? (
          <Button
            title="Mulai mencatat"
            loading={saving}
            onPress={() => void handleSave()}
          />
        ) : (
          <Button title="Lanjut" onPress={handleNext} />
        )}
      </StickyFooter>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
  },
  topBar: {
    paddingLeft: 10,
    paddingRight: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  progress: {
    flex: 1,
    flexDirection: "row",
    gap: 5,
  },
  progressPart: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  container: {
    paddingTop: 26,
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 16,
  },
  plate: {
    width: 230,
    height: 230,
    borderRadius: 115,
    alignSelf: "center",
  },
});
