import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Svg, { Circle } from "react-native-svg";

import { Button } from "@/components/button";
import { PlatformIcon } from "@/components/platform-icon";
import { ScreenHeader } from "@/components/screen-header";
import { StickyFooter } from "@/components/sticky-footer";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { radius, spacing } from "@/theme";
import { triggerSelectionHaptic, triggerSuccessHaptic } from "@/utils/haptics";
import {
  ACTIVITY_OPTIONS,
  computeBmiSummary,
  GOAL_OPTIONS,
} from "@/utils/nutrition";

export function ProfileScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { profile, weeklyStreak, loggedDates, logWeight } = useSwaboga();

  const [weightInput, setWeightInput] = useState(
    profile ? String(profile.weightKg) : ""
  );
  const [savingWeight, setSavingWeight] = useState(false);
  const [weightFeedback, setWeightFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setWeightInput(String(profile.weightKg));
    }
  }, [profile]);

  const cardSurfaceStyle = {
    backgroundColor: palette.surface,
    borderColor: palette.border,
  };

  const inputSurfaceStyle = {
    backgroundColor: palette.surfaceElevated,
    borderColor: palette.border,
    color: palette.text,
  };

  if (!profile) {
    return (
      <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
        <ScreenHeader title="Profil" subtitle="Target Nutrisi & Preferensi" />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={styles.scroll}
          contentContainerStyle={styles.container}
        >
          <View style={[styles.card, cardSurfaceStyle]}>
            <ThemedText variant="headline">Profil Belum Dibuat</ThemedText>
            <ThemedText variant="subhead">
              Lengkapi data tubuh Anda untuk menghitung kebutuhan kalori dan
              makro harian.
            </ThemedText>
          </View>
        </ScrollView>

        <StickyFooter insideTabs>
          <Button
            title="Buat Profil Sekarang"
            size="lg"
            onPress={() => router.push("/onboarding")}
          />
        </StickyFooter>
      </View>
    );
  }

  const activityOption = ACTIVITY_OPTIONS.find(
    (item) => item.value === profile.activityLevel
  );
  const activityLabel = activityOption?.label ?? profile.activityLevel;
  const goalOption = GOAL_OPTIONS.find((item) => item.value === profile.goal);
  const goalLabel = goalOption?.label ?? profile.goal;
  const bmiSummary = computeBmiSummary(profile.weightKg, profile.heightCm);

  const handleQuickWeightSave = async () => {
    const parsed = Number(weightInput);
    if (!Number.isFinite(parsed) || parsed < 30 || parsed > 250) {
      setWeightFeedback("Masukkan berat antara 30 hingga 250 kg.");
      return;
    }

    setSavingWeight(true);
    setWeightFeedback(null);
    try {
      await logWeight(parsed);
      triggerSuccessHaptic();
      setWeightFeedback(`Berat diperbarui menjadi ${parsed} kg.`);
      showToast(`Berat diperbarui menjadi ${parsed} kg.`);
    } catch (err) {
      setWeightFeedback(
        err instanceof Error ? err.message : "Gagal menyimpan berat badan."
      );
    } finally {
      setSavingWeight(false);
    }
  };

  const avatarInitial =
    profile.name.trim().slice(0, 1).toUpperCase() || "K";
  const ringRatio = Math.min(1, Math.max(0.25, weeklyStreak > 0 ? 0.85 : 0.45));
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      <ScreenHeader
        title="Profil"
        subtitle={`${profile.name} · Target & Preferensi`}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.scroll}
        contentContainerStyle={styles.container}
      >
        <View style={[styles.card, cardSurfaceStyle]}>
          <View style={styles.identityRow}>
            <View style={styles.avatarRingWrap}>
              <Svg width={56} height={56} viewBox="0 0 56 56">
                <Circle
                  cx={28}
                  cy={28}
                  r={ringRadius}
                  stroke={palette.track}
                  strokeWidth={3.5}
                  fill={palette.surfaceElevated}
                />
                <Circle
                  cx={28}
                  cy={28}
                  r={ringRadius}
                  stroke={palette.accent}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  strokeDasharray={`${ringCircumference} ${ringCircumference}`}
                  strokeDashoffset={ringCircumference * (1 - ringRatio)}
                  transform="rotate(-90 28 28)"
                  fill="none"
                />
              </Svg>
              <View style={styles.avatarInitialOverlay} pointerEvents="none">
                <ThemedText
                  variant="title"
                  style={{ color: palette.accentText, fontWeight: "700" }}
                >
                  {avatarInitial}
                </ThemedText>
              </View>
            </View>

            <View style={styles.flexOne}>
              <View style={styles.identityTopLine}>
                <ThemedText variant="title" numberOfLines={1}>
                  {profile.name}
                </ThemedText>
                <View
                  style={[
                    styles.bmiPill,
                    { backgroundColor: palette.surfaceElevated },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    style={[
                      styles.tabularNum,
                      { color: palette.protein, fontWeight: "700" },
                    ]}
                  >
                    IMT {bmiSummary.bmi} · {bmiSummary.label}
                  </ThemedText>
                </View>
              </View>
              <ThemedText variant="subhead" style={styles.tabularNum}>
                {profile.gender === "male" ? "Pria" : "Wanita"} · {profile.age}{" "}
                th · {profile.heightCm} cm · {profile.weightKg} kg
              </ThemedText>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit Profil Diri"
              hitSlop={8}
              onPress={() => {
                triggerSelectionHaptic();
                router.push("/edit-profile");
              }}
              style={({ pressed }) => [
                styles.editProfileBtn,
                pressed && styles.pressed,
              ]}
            >
              <PlatformIcon
                sf="pencil"
                material="edit"
                size={18}
                color={palette.textMuted}
              />
            </Pressable>
          </View>

          {/* Compact 3-Tile Profile Summary (read-only; tap top-right pencil to edit) */}
          <View style={styles.metricTileRow}>
            {(
              [
                {
                  key: "goal",
                  title: "Target",
                  value: `${profile.targetWeightKg} kg`,
                  sub: goalLabel,
                  color: palette.accentText,
                  sf: "target" as const,
                  material: "flag" as const,
                },
                {
                  key: "activity",
                  title: "Aktivitas",
                  value: `${activityOption?.multiplier ?? 1.2}x`,
                  sub: activityLabel,
                  color: palette.protein,
                  sf: "figure.walk" as const,
                  material: "directions-run" as const,
                },
                {
                  key: "streak",
                  title: "Konsistensi",
                  value: `${weeklyStreak} streak`,
                  sub: `${loggedDates.length} hari`,
                  color: palette.streak,
                  sf: "flame.fill" as const,
                  material: "local-fire-department" as const,
                },
              ] as const
            ).map((tile) => (
              <View
                key={tile.key}
                style={[
                  styles.metricTile,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.border,
                  },
                ]}
              >
                <View style={styles.tileHeader}>
                  <PlatformIcon
                    sf={tile.sf}
                    material={tile.material}
                    size={13}
                    color={tile.color}
                  />
                  <ThemedText variant="caption">{tile.title}</ThemedText>
                </View>
                <ThemedText
                  variant="subhead"
                  style={[
                    styles.tabularNum,
                    { fontWeight: "700", color: tile.color },
                  ]}
                  numberOfLines={1}
                >
                  {tile.value}
                </ThemedText>
                <ThemedText variant="caption" numberOfLines={1}>
                  {tile.sub}
                </ThemedText>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.card, cardSurfaceStyle]}>
          <ThemedText variant="headline">Rincian Kebutuhan Harian</ThemedText>
          <InfoRow label="BMR (Energi Basal)" value={`${profile.bmr} kkal`} />
          <InfoRow label="TDEE (Total Harian)" value={`${profile.tdee} kkal`} />
          <InfoRow
            label="Target Kalori Harian"
            value={`${profile.dailyCalories} kkal`}
            highlight={palette.accentText}
          />
          <InfoRow
            label="Target Protein"
            value={`${profile.targetProteinG} g`}
            highlight={palette.protein}
          />
          <InfoRow
            label="Target Karbohidrat"
            value={`${profile.targetCarbsG} g`}
            highlight={palette.carbs}
          />
          <InfoRow
            label="Target Lemak"
            value={`${profile.targetFatG} g`}
            highlight={palette.fat}
          />
          <InfoRow
            label="Target Air Minum"
            value={`${profile.dailyWaterMl} ml`}
            highlight={palette.water}
            last
          />
        </View>

        <View style={[styles.card, cardSurfaceStyle]}>
          <ThemedText variant="headline">Perbarui Berat Badan</ThemedText>
          <View style={styles.weightFormRow}>
            <TextInput
              value={weightInput}
              onChangeText={setWeightInput}
              keyboardType="decimal-pad"
              placeholder="Misal: 64.5"
              placeholderTextColor={palette.textSubtle}
              style={[styles.input, styles.flexOne, inputSurfaceStyle]}
            />
            <Button
              title="Catat"
              loading={savingWeight}
              onPress={() => void handleQuickWeightSave()}
            />
          </View>
          {weightFeedback ? (
            <ThemedText variant="caption" style={{ color: palette.accentText }}>
              {weightFeedback}
            </ThemedText>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function InfoRow({
  label,
  value,
  highlight,
  last = false,
}: {
  label: string;
  value: string;
  highlight?: string;
  last?: boolean;
}) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        styles.infoRow,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: palette.separator,
        },
      ]}
    >
      <ThemedText variant="body">{label}</ThemedText>
      <ThemedText
        variant="headline"
        style={[styles.tabularNum, highlight ? { color: highlight } : undefined]}
      >
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  avatarRingWrap: {
    width: 56,
    height: 56,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitialOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  identityTopLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.xs + 2,
  },
  bmiPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  metricTileRow: {
    flexDirection: "row",
    gap: spacing.xs + 2,
  },
  metricTile: {
    flex: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.sm,
    gap: 2,
  },
  tileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  editProfileBtn: {
    alignSelf: "flex-start",
    padding: 6,
    borderRadius: radius.full,
  },
  pressed: {
    opacity: 0.76,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  weightFormRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
  },
  flexOne: {
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.sm,
    borderCurve: "continuous",
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm + 2,
    fontSize: 16,
  },
});
