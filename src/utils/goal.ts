import type { GoalType, UserProfile } from "../types/nutrition";
import { calculateNutritionTargets } from "./nutrition";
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

/** Corrects a saved profile whose goal contradicts its target weight. */
export function alignProfileGoal(profile: UserProfile): UserProfile {
  const goal = resolveGoal(
    profile.goal,
    profile.weightKg,
    profile.targetWeightKg
  );
  if (goal === profile.goal) return profile;
  const aligned = { ...profile, goal };
  return { ...aligned, ...calculateNutritionTargets(aligned) };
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
