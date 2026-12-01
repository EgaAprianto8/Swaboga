import type { GoalType } from "../types/nutrition";

export type OnboardingStepId =
  | "gender"
  | "body"
  | "activity"
  | "goal"
  | "target"
  | "reveal";

export interface OnboardingStepMeta {
  id: OnboardingStepId;
  shortTitle: string;
}

export const ONBOARDING_STEPS: readonly OnboardingStepMeta[] = [
  { id: "gender", shortTitle: "Jenis Kelamin" },
  { id: "body", shortTitle: "Data Diri" },
  { id: "activity", shortTitle: "Aktivitas" },
  { id: "goal", shortTitle: "Tujuan" },
  { id: "target", shortTitle: "Target Berat" },
  { id: "reveal", shortTitle: "Rencana Anda" },
] as const;

export interface BodyMetricsValidationInput {
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
}

/** Suggests a healthy starting target weight when the user switches goal before editing target manually. */
export function suggestTargetWeightKg(
  weightKg: number,
  goal: GoalType
): number {
  const safeWeight = Number.isFinite(weightKg) && weightKg >= 30 ? weightKg : 65;
  if (goal === "lose") {
    return Math.max(35, Math.round((safeWeight - 3) * 10) / 10);
  }
  if (goal === "gain") {
    return Math.min(250, Math.round((safeWeight + 3) * 10) / 10);
  }
  return Math.round(safeWeight * 10) / 10;
}

/** Validates required measurements on Body Data (step 1) and Target Weight (step 4). */
export function validateOnboardingStep(
  stepIndex: number,
  values: BodyMetricsValidationInput
): string | null {
  if (stepIndex === 1) {
    if (!Number.isFinite(values.age) || values.age < 12 || values.age > 100) {
      return "Usia harus antara 12 hingga 100 tahun.";
    }
    if (
      !Number.isFinite(values.heightCm) ||
      values.heightCm < 100 ||
      values.heightCm > 240
    ) {
      return "Tinggi badan harus antara 100 hingga 240 cm.";
    }
    if (
      !Number.isFinite(values.weightKg) ||
      values.weightKg < 30 ||
      values.weightKg > 250
    ) {
      return "Berat badan harus antara 30 hingga 250 kg.";
    }
  }

  if (stepIndex === 4) {
    if (
      !Number.isFinite(values.targetWeightKg) ||
      values.targetWeightKg < 30 ||
      values.targetWeightKg > 250
    ) {
      return "Target berat badan harus antara 30 hingga 250 kg.";
    }
  }

  return null;
}
