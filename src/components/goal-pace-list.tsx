import { View } from "react-native";

import { SectionTitle } from "@/components/controls";
import { ChoiceList } from "@/components/form-controls";
import { useTodayKey } from "@/hooks/use-current-time";
import type { GoalPace, ProfileInput } from "@/types/nutrition";
import { formatFullDate, parseDateKey, shiftDateKey } from "@/utils/date";
import { estimateDaysToTarget } from "@/utils/goal";
import { formatNumber } from "@/utils/number";
import { calculateNutritionTargets, PACE_OPTIONS } from "@/utils/nutrition";

/** Pace choices, each with the calories it takes and when the target is reached. */
export function GoalPaceList({
  input,
  onChange,
}: {
  input: ProfileInput;
  onChange: (next: GoalPace) => void;
}) {
  const todayKey = useTodayKey();
  if (input.goal === "maintain") return null;

  const options = PACE_OPTIONS.map(({ value, label }) => {
    const choice = { ...input, goalPace: value };
    const { dailyCalories, tdee } = calculateNutritionTargets(choice);
    const days = estimateDaysToTarget(choice);
    const kcal = formatNumber(Math.abs(dailyCalories - tdee));
    const kind = input.goal === "lose" ? "Defisit" : "Surplus";
    return {
      value,
      label,
      description:
        days === null
          ? "Target tidak tercapai dengan batas kalori minimum"
          : `${kind} ${kcal} kkal per hari, tercapai sekitar ${formatFullDate(
              parseDateKey(shiftDateKey(todayKey, days))
            )}`,
    };
  });

  return (
    <View>
      <SectionTitle title="Kecepatan" />
      <ChoiceList options={options} value={input.goalPace} onChange={onChange} />
    </View>
  );
}
