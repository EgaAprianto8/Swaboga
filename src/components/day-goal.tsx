import { View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { ON_HEAD } from "@/theme";
import type { GoalRecord } from "@/utils/goal-history";
import { formatNumber } from "@/utils/number";
import { GOAL_OPTIONS } from "@/utils/nutrition";

/** The goal and calorie target of one day, for a green header. */
export function DayGoal({ record }: { record: GoalRecord }) {
  return (
    <View>
      <ThemedText
        variant="subhead"
        style={{ color: ON_HEAD.text, fontWeight: "700" }}
      >
        {GOAL_OPTIONS.find((option) => option.value === record.goal)?.label}
      </ThemedText>
      <ThemedText variant="caption" style={{ color: ON_HEAD.muted }}>
        target {formatNumber(record.dailyCalories)} kkal
      </ThemedText>
    </View>
  );
}
