import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { ErrorNote, SectionTitle } from "@/components/controls";
import { ChoiceList } from "@/components/form-controls";
import { StickyFooter } from "@/components/sticky-footer";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import type { ActivityLevel, UserProfile } from "@/types/nutrition";
import { triggerSuccessHaptic } from "@/utils/haptics";
import { goBackOrHome } from "@/utils/navigation";
import { formatNumber } from "@/utils/number";
import { ACTIVITY_OPTIONS, calculateNutritionTargets } from "@/utils/nutrition";
import {
  describeCause,
  describeReview,
  describeWeeklyChange,
  type TargetReview,
} from "@/utils/target-review";

/** Shows how the weight differs from the forecast and lets the user decide. */
export function TargetReviewScreen() {
  const { status, profile, targetReview } = useSwaboga();
  // Saving a choice ends the review, so the screen keeps the one it opened with.
  const [opened, setOpened] = useState<{
    profile: UserProfile;
    review: TargetReview;
  } | null>(null);
  if (status === "loading") return null;
  if (!opened && profile && targetReview) {
    setOpened({ profile, review: targetReview });
  }
  if (opened) return <ReviewForm {...opened} />;
  return profile && targetReview ? null : <Redirect href="/profile" />;
}

function ReviewForm({
  profile,
  review,
}: {
  profile: UserProfile;
  review: TargetReview;
}) {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { saveProfile, dismissReviewNotice } = useSwaboga();
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile.activityLevel
  );
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const activityChanged = activityLevel !== profile.activityLevel;
  const change = activityChanged
    ? { activityLevel, calorieAdjustment: 0 }
    : review.suggestedAdjustment !== null
      ? { calorieAdjustment: review.suggestedAdjustment }
      : null;
  const newCalories = change
    ? calculateNutritionTargets({ ...profile, ...change }).dailyCalories
    : profile.dailyCalories;

  const finish = async (work: () => Promise<unknown>, message: string) => {
    setErrorText(null);
    setSaving(true);
    try {
      await work();
      triggerSuccessHaptic();
      showToast(message);
      goBackOrHome(router);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Gagal menyimpan perubahan."
      );
      setSaving(false);
    }
  };

  const facts = [
    { label: "Perkiraan", value: describeWeeklyChange(review.plannedWeeklyKg) },
    { label: "Kenyataan", value: describeWeeklyChange(review.actualWeeklyKg) },
    {
      label: "Catatan makan",
      value: `${review.loggedDays} dari ${review.totalDays} hari`,
    },
    ...(review.cause === "logs"
      ? []
      : [
          {
            label: "Rata-rata makan",
            value: `${formatNumber(review.averageIntake)} dari ${formatNumber(review.averageTarget)} kkal`,
          },
        ]),
  ];

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <SubScreenHeader title="Evaluasi target" />
      <ScrollView contentContainerStyle={styles.container}>
        <View>
          <ThemedText variant="section">
            {describeReview(profile.goal, review)}
          </ThemedText>
          <ThemedText variant="subhead">{describeCause(review)}</ThemedText>
        </View>
        <View>
          {facts.map((fact) => (
            <View
              key={fact.label}
              style={[styles.fact, { borderBottomColor: palette.separator }]}
            >
              <ThemedText style={styles.factLabel}>{fact.label}</ThemedText>
              <ThemedText style={styles.factValue}>{fact.value}</ThemedText>
            </View>
          ))}
        </View>
        <View>
          <SectionTitle title="Aktivitas masih sama?" />
          <ChoiceList
            options={ACTIVITY_OPTIONS}
            value={activityLevel}
            onChange={setActivityLevel}
          />
        </View>
        {errorText ? <ErrorNote message={errorText} /> : null}
      </ScrollView>
      <StickyFooter>
        {change ? (
          <Button
            title={activityChanged ? "Ubah aktivitas" : "Sesuaikan target"}
            trailing={`${formatNumber(newCalories)} kkal`}
            loading={saving}
            onPress={() =>
              void finish(
                () => saveProfile({ ...profile, ...change }),
                `Target harian kini ${formatNumber(newCalories)} kkal.`
              )
            }
          />
        ) : null}
        <Button
          title={`Biarkan ${formatNumber(profile.dailyCalories)} kkal`}
          variant="secondary"
          disabled={saving}
          onPress={() => void finish(dismissReviewNotice, "Target tidak diubah.")}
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
    paddingTop: 6,
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 20,
  },
  fact: {
    minHeight: 48,
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  factLabel: {
    flexShrink: 0,
  },
  factValue: {
    flexShrink: 1,
    fontWeight: "700",
    textAlign: "right",
  },
});
