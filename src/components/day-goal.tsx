import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Segmented, type SegmentOption, TextLink } from "@/components/controls";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useToast } from "@/hooks/use-toast";
import { ON_HEAD } from "@/theme";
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

/**
 * The goal of one day, for a green header. Days before the first record can get
 * one afterwards.
 */
export function DayGoal({
  dateKey,
  todayKey,
}: {
  dateKey: string;
  todayKey: string;
}) {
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
        <View style={styles.text}>
          <ThemedText
            variant="subhead"
            style={{ color: ON_HEAD.text, fontWeight: "700" }}
          >
            {goalLabel ?? "Tujuan belum diisi"}
          </ThemedText>
          {record ? (
            <ThemedText variant="caption" style={{ color: ON_HEAD.muted }}>
              target {about}
              {formatNumber(record.dailyCalories)} kkal
            </ThemedText>
          ) : null}
        </View>
        {canChoose ? (
          <TextLink
            title={choosing ? "Batal" : record ? "Ubah" : "Isi"}
            accessibilityLabel={
              choosing ? "Batal mengisi tujuan" : "Isi tujuan saat itu"
            }
            color={ON_HEAD.highlight}
            onPress={() => setChoosing(!choosing)}
          />
        ) : null}
      </View>
      {canChoose && choosing ? (
        <View style={styles.choices}>
          <ThemedText variant="caption" style={{ color: ON_HEAD.text }}>
            Untuk semua hari sebelum{" "}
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
