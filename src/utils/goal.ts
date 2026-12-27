import type { GoalType, ProfileInput, UserProfile } from "../types/nutrition";
import { calculateNutritionTargets, KCAL_PER_KG } from "./nutrition";
import { suggestTargetWeightKg } from "./onboarding";

/**
 * Weight changes under 3% count as maintenance (Stevens et al. 2006), so daily
 * ups and downs around the target do not move the calorie target.
 */
const MAINTAIN_BAND = 0.03;

/** The goal a newly chosen target weight stands for. */
export function goalForTarget(
  weightKg: number,
  targetWeightKg: number
): GoalType {
  if (targetWeightKg < weightKg) return "lose";
  if (targetWeightKg > weightKg) return "gain";
  return "maintain";
}

/**
 * Keeps a goal in step with the weights. Losing or gaining lasts until the target
 * is reached; maintaining lasts until the weight leaves the band around it.
 */
export function resolveGoal(
  goal: GoalType,
  weightKg: number,
  targetWeightKg: number
): GoalType {
  const needed = goalForTarget(weightKg, targetWeightKg);
  if (goal === needed) return goal;
  const nearTarget =
    Math.abs(weightKg - targetWeightKg) <= targetWeightKg * MAINTAIN_BAND;
  return nearTarget ? "maintain" : needed;
}

/**
 * Works out a saved profile again, so one whose goal contradicts its target weight
 * or that was saved with an older formula is corrected when it is read.
 */
export function alignProfileGoal(profile: UserProfile): UserProfile {
  const goal = resolveGoal(
    profile.goal,
    profile.weightKg,
    profile.targetWeightKg
  );
  const aligned = { ...profile, goal };
  return { ...aligned, ...calculateNutritionTargets(aligned) };
}

const MAX_ESTIMATE_DAYS = 3650;

/**
 * Days until the target weight, or null when it stays out of reach. Goes day by day
 * because the calorie target is worked out again as the weight changes, and uses
 * the real deficit, which the minimum calories can make smaller.
 */
export function estimateDaysToTarget(input: ProfileInput): number | null {
  const { goal, targetWeightKg } = input;
  if (goal === "maintain") return null;
  let weightKg = input.weightKg;
  if (goalForTarget(weightKg, targetWeightKg) !== goal) return null;
  for (let day = 1; day <= MAX_ESTIMATE_DAYS; day += 1) {
    const targets = calculateNutritionTargets({ ...input, weightKg });
    const change = (targets.dailyCalories - targets.tdee) / KCAL_PER_KG;
    if (goal === "lose" ? change >= 0 : change <= 0) return null;
    weightKg += change;
    if (goalForTarget(weightKg, targetWeightKg) !== goal) return day;
  }
  return null;
}

/** What the user set last in a form: nothing yet, the target weight, or the goal. */
export type GoalChoice =
  | { by: "saved"; goal: GoalType }
  | { by: "target"; goal: GoalType }
  | { by: "goal"; goal: GoalType };

/** Goal and target weight for a form, where the last choice moves the other one. */
export function resolveGoalForm(
  choice: GoalChoice,
  weightKg: number,
  typedTargetKg: number | null
): { goal: GoalType; suggestedTargetKg: number | null } {
  const { goal } = choice;
  if (typedTargetKg === null) {
    return { goal, suggestedTargetKg: suggestTargetWeightKg(weightKg, goal) };
  }
  // A field is being retyped, so there is nothing to compare yet.
  if (!(weightKg >= 30) || !(typedTargetKg >= 30)) {
    return { goal, suggestedTargetKg: null };
  }
  if (choice.by === "target") {
    return {
      goal: goalForTarget(weightKg, typedTargetKg),
      suggestedTargetKg: null,
    };
  }
  const resolved = resolveGoal(goal, weightKg, typedTargetKg);
  if (choice.by === "goal" && resolved !== goal) {
    return { goal, suggestedTargetKg: suggestTargetWeightKg(weightKg, goal) };
  }
  return { goal: resolved, suggestedTargetKg: null };
}
