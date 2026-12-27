import { useState } from "react";

import type { GoalType, UserProfile } from "@/types/nutrition";
import { type GoalChoice, resolveGoalForm } from "@/utils/goal";
import { formatDecimal, parseDecimalInput } from "@/utils/number";

/** Goal and target weight fields that cannot contradict each other. */
export function useGoalForm(profile: UserProfile | null, weightKg: number) {
  const [choice, setChoice] = useState<GoalChoice>({
    by: "saved",
    goal: profile?.goal ?? "maintain",
  });
  // Null follows the suggestion for the chosen goal until the user edits it.
  const [typedTarget, setTypedTarget] = useState<string | null>(
    profile ? formatDecimal(profile.targetWeightKg) : null
  );
  const { goal, suggestedTargetKg } = resolveGoalForm(
    choice,
    weightKg,
    typedTarget === null ? null : parseDecimalInput(typedTarget)
  );

  return {
    goal,
    targetText:
      suggestedTargetKg === null
        ? (typedTarget ?? "")
        : formatDecimal(suggestedTargetKg),
    setGoal: (next: GoalType) => setChoice({ by: "goal", goal: next }),
    setTargetText: (text: string) => {
      setTypedTarget(text);
      setChoice({ by: "target", goal });
    },
  };
}
