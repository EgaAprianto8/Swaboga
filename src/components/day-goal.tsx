import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Segmented, type SegmentOption, TextLink } from "@/components/controls";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import type { GoalType } from "@/types/nutrition";
import { formatDisplayDate } from "@/utils/date";
import { getFirstRecordedKey, PAST_GOAL_KEY } from "@/utils/goal-history";
import { formatNumber } from "@/utils/number";
import { GOAL_OPTIONS } from "@/utils/nutrition";

const SHORT_GOALS: readonly SegmentOption<GoalType>[] = [
  { value: "lose", label: "Turunkan" },
  { value: "maintain", label: "Jaga" },
  { value: "gain", label: "Naikkan" },
];

/** The goal of one day. Days before the first record can get one afterwards. */
export function DayGoal({
  dateKey,
  todayKey,
}: {
  dateKey: string;
  todayKey: string;
}) {
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { goalHistory, getGoalOn, setPastGoal } = useSwaboga();
  const [choosing, setChoosing] = useState(false);

  const record = getGoalOn(dateKey);
  const firstKey = getFirstRecordedKey(goalHistory);
  const canChoose = firstKey !== null && dateKey < firstKey;
  const goalLabel = GOAL_OPTIONS.find(
    (option) => option.value === record?.goal
  )?.label;
  // Targets for a goal filled in later are worked out from the current profile.
  const about = record?.dateKey === PAST_GOAL_KEY ? "sekitar " : "";

  const choose = async (goal: GoalType) => {
    try {
      await setPastGoal(goal);
      setChoosing(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Tujuan gagal disimpan.",
        "error"
      );
    }
  };

  return (
    <View>
      <View style={styles.row}>
        <ThemedText
          variant="caption"
          style={[styles.text, { color: palette.text }]}
        >
          {record
            ? `${goalLabel}, target ${about}${formatNumber(record.dailyCalories)} kkal`
            : "Tujuan saat itu belum diisi"}
        </ThemedText>
        {canChoose ? (
          <TextLink
            title={choosing ? "Batal" : record ? "Ubah" : "Isi tujuan"}
            accessibilityLabel={
              choosing ? "Batal mengisi tujuan" : "Isi tujuan saat itu"
            }
            onPress={() => setChoosing(!choosing)}
          />
        ) : null}
      </View>
      {canChoose && choosing ? (
        <View style={styles.choices}>
          <ThemedText variant="caption" style={{ color: palette.text }}>
            Tujuan berat untuk semua hari sebelum{" "}
            {firstKey === todayKey
              ? "hari ini"
              : formatDisplayDate(firstKey, todayKey)}
          </ThemedText>
          <Segmented
            options={SHORT_GOALS}
            value={record?.goal ?? null}
            onChange={(goal) => void choose(goal)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  text: {
    flex: 1,
  },
  choices: {
    marginBottom: 12,
    gap: 6,
  },
});
