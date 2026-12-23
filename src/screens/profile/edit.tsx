import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { ErrorNote, SectionTitle, Segmented } from "@/components/controls";
import {
  ChoiceList,
  StepperRow,
  TargetCard,
} from "@/components/form-controls";
import { StickyFooter } from "@/components/sticky-footer";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { Field } from "@/components/themed-input";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import type { ActivityLevel, Gender, GoalType } from "@/types/nutrition";
import { triggerSuccessHaptic } from "@/utils/haptics";
import { goBackOrHome } from "@/utils/navigation";
import { formatDecimal, formatNumber, parseDecimalInput } from "@/utils/number";
import {
  ACTIVITY_OPTIONS,
  calculateNutritionTargets,
  computeBmiSummary,
  GOAL_OPTIONS,
} from "@/utils/nutrition";
import { validateOnboardingStep } from "@/utils/onboarding";

const GENDERS = [
  { value: "male", label: "Pria" },
  { value: "female", label: "Wanita" },
] as const;

/** Every body figure and goal on one page, with the new target worked out live. */
export function EditProfileScreen() {
  const { status } = useSwaboga();
  // Opened from a link, the saved figures arrive a moment after the screen.
  return status === "loading" ? null : <EditProfileForm />;
}

function EditProfileForm() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { profile, saveProfile } = useSwaboga();

  const [name, setName] = useState(profile?.name ?? "");
  const [gender, setGender] = useState<Gender>(profile?.gender ?? "male");
  const [age, setAge] = useState(profile ? formatDecimal(profile.age) : "");
  const [height, setHeight] = useState(
    profile ? formatDecimal(profile.heightCm) : ""
  );
  const [weight, setWeight] = useState(
    profile ? formatDecimal(profile.weightKg) : ""
  );
  const [targetWeight, setTargetWeight] = useState(
    profile ? formatDecimal(profile.targetWeightKg) : ""
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile?.activityLevel ?? "light"
  );
  const [goal, setGoal] = useState<GoalType>(profile?.goal ?? "maintain");
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const input = {
    name: name.trim() || "Pengguna Kaloop",
    gender,
    age: parseDecimalInput(age),
    heightCm: parseDecimalInput(height),
    weightKg: parseDecimalInput(weight),
    targetWeightKg: parseDecimalInput(targetWeight),
    activityLevel,
    goal,
  };
  const problem =
    validateOnboardingStep(1, input) ?? validateOnboardingStep(4, input);
  const bmi = problem ? null : computeBmiSummary(input.weightKg, input.heightCm);

  const typed = (setValue: (text: string) => void) => (text: string) => {
    setErrorText(null);
    setValue(text);
  };

  const handleSave = async () => {
    if (problem) {
      setErrorText(problem);
      return;
    }
    setErrorText(null);
    setSaving(true);
    try {
      await saveProfile(input);
      triggerSuccessHaptic();
      showToast("Profil diperbarui.");
      goBackOrHome(router);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan perubahan."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <SubScreenHeader title="Ubah profil" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
      >
        <View style={styles.name}>
          <Field label="Nama" value={name} onChangeText={setName} />
        </View>
        <Segmented options={GENDERS} value={gender} onChange={setGender} />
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
          <StepperRow
            label="Target berat"
            unit="kg"
            value={targetWeight}
            onChangeText={typed(setTargetWeight)}
            step={0.5}
            min={30}
            max={250}
            startAt={60}
          />
        </View>
        <View>
          <SectionTitle title="Aktivitas" />
          <ChoiceList
            options={ACTIVITY_OPTIONS}
            value={activityLevel}
            onChange={setActivityLevel}
          />
        </View>
        <View>
          <SectionTitle title="Tujuan" />
          <ChoiceList options={GOAL_OPTIONS} value={goal} onChange={setGoal} />
        </View>
        {bmi ? (
          <View style={styles.result}>
            <TargetCard targets={calculateNutritionTargets(input)} />
            <ThemedText variant="subhead">
              IMT {formatNumber(bmi.bmi, 1)}, {bmi.label.toLowerCase()}
            </ThemedText>
          </View>
        ) : null}
        {errorText ? <ErrorNote message={errorText} /> : null}
      </ScrollView>
      <StickyFooter>
        <Button
          title="Simpan perubahan"
          loading={saving}
          onPress={() => void handleSave()}
        />
      </StickyFooter>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 16,
  },
  name: {
    flexDirection: "row",
  },
  result: {
    gap: 10,
  },
});
