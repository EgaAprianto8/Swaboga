import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { Button } from "@/components/button";
import { CalorieRing } from "@/components/calorie-ring";
import { HydrationCustomModal } from "@/components/hydration-custom-modal";
import { PlatformIcon } from "@/components/platform-icon";
import { ProgressBar } from "@/components/progress-bar";
import { ScreenHeader } from "@/components/screen-header";
import { SwabogaSlimMealWidgetCard } from "@/components/swaboga-widget-preview";
import { ThemedText } from "@/components/themed-text";
import { useCurrentTime } from "@/hooks/use-current-time";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { radius, spacing } from "@/theme";
import {
  formatDisplayDate,
  formatShortWeekday,
  getRecentDateKeys,
  parseDateKey,
  shiftDateKey,
  toLocalDateKey,
} from "@/utils/date";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { inferDefaultMealType } from "@/utils/my-foods";
import { inferWidgetDayPhase } from "@/widgets/swaboga-widget-mapper";

export function DashboardScreen() {
  const router = useRouter();
  const { isDark, palette } = useAppTheme();
  const { showToast } = useToast();
  const {
    status,
    errorMessage,
    profile,
    selectedDate,
    setSelectedDate,
    foodLogs,
    waterMl,
    summary,
    loggedDates,
    refresh,
    adjustWater,
  } = useSwaboga();
  const [showHydrationModal, setShowHydrationModal] = useState(false);
  const now = useCurrentTime();

  if (status === "loading") {
    return (
      <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
        <ScreenHeader
          title="Kaloop"
          subtitle="Memuat catatan..."
          showBrandMark
        />
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={palette.accent} />
          <ThemedText variant="subhead">Menyiapkan data asupan...</ThemedText>
        </View>
      </View>
    );
  }

  if (status === "error") {
    return (
      <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
        <ScreenHeader
          title="Kaloop"
          subtitle="Terjadi kendala"
          showBrandMark
        />
        <View style={styles.centerState}>
          <ThemedText variant="headline">Gagal Membuka Data</ThemedText>
          <ThemedText variant="subhead" style={styles.centeredText}>
            {errorMessage ?? "Terjadi kesalahan saat membaca database lokal."}
          </ThemedText>
          <Button title="Coba Lagi" onPress={() => void refresh()} />
        </View>
      </View>
    );
  }

  if (!profile) {
    return <Redirect href="/onboarding" />;
  }

  const todayKey = toLocalDateKey(now);
  const weekStripKeys = getRecentDateKeys(todayKey, 7);
  const loggedDateSet = new Set(loggedDates);

  const selectDate = (dateKey: string) => {
    triggerSelectionHaptic();
    setSelectedDate(dateKey);
  };

  const handleWaterAdjust = (deltaMl: number, customMessage?: string) => {
    triggerSelectionHaptic();
    void adjustWater(deltaMl);
    if (customMessage) {
      showToast(customMessage, "info");
      return;
    }
    showToast(
      deltaMl > 0
        ? `Air minum +${deltaMl} ml`
        : `Air minum -${Math.abs(deltaMl)} ml`,
      "info"
    );
  };

  const currentMealSlot = inferDefaultMealType(now);
  const currentDayPhase = inferWidgetDayPhase(now);
  const waterPct = Math.round(
    (waterMl / Math.max(1, profile.dailyWaterMl)) * 100
  );
  const waterTargetGlasses = Math.max(
    1,
    Math.round(profile.dailyWaterMl / 250)
  );
  const ambientOpacity = isDark ? 0.08 : 0.06;

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      {/* Subtle Ambient Depth Orbs */}
      <View pointerEvents="none" style={styles.ambientLayer}>
        <View
          style={[
            styles.ambientOrbTop,
            { backgroundColor: palette.accent, opacity: ambientOpacity },
          ]}
        />
        <View
          style={[
            styles.ambientOrbMid,
            { backgroundColor: palette.protein, opacity: ambientOpacity * 0.7 },
          ]}
        />
      </View>

      <ScreenHeader title="Kaloop" showBrandMark />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
      >
        {/* 7-Day Interactive Strip */}
        <View
          style={[
            styles.dateCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.dateHeaderRow}>
            <Pressable
              accessibilityLabel="Hari sebelumnya"
              onPress={() => selectDate(shiftDateKey(selectedDate, -1))}
              style={({ pressed }) => [
                styles.iconBtn,
                { backgroundColor: palette.surfaceElevated },
                pressed && styles.btnPressed,
              ]}
            >
              <PlatformIcon
                sf="chevron.left"
                material="chevron-left"
                size={18}
              />
            </Pressable>

            <Pressable
              onPress={() => selectDate(todayKey)}
              style={styles.dateTitleWrap}
            >
              <ThemedText variant="headline">
                {formatDisplayDate(selectedDate, todayKey)}
              </ThemedText>
            </Pressable>

            <Pressable
              accessibilityLabel="Hari berikutnya"
              onPress={() => selectDate(shiftDateKey(selectedDate, 1))}
              style={({ pressed }) => [
                styles.iconBtn,
                { backgroundColor: palette.surfaceElevated },
                pressed && styles.btnPressed,
              ]}
            >
              <PlatformIcon
                sf="chevron.right"
                material="chevron-right"
                size={18}
              />
            </Pressable>
          </View>

          <View style={styles.weekStrip}>
            {weekStripKeys.map((dayKey) => {
              const isSelected = dayKey === selectedDate;
              const hasLog = loggedDateSet.has(dayKey);
              const dayNum = parseDateKey(dayKey).getDate();

              return (
                <Pressable
                  key={dayKey}
                  onPress={() => selectDate(dayKey)}
                  style={[
                    styles.dayPill,
                    isSelected
                      ? { backgroundColor: palette.accent }
                      : { backgroundColor: palette.surfaceElevated },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    style={{
                      fontSize: 11,
                      color: isSelected ? palette.onTint : palette.textMuted,
                    }}
                  >
                    {formatShortWeekday(dayKey)}
                  </ThemedText>
                  <ThemedText
                    variant="subhead"
                    style={[
                      styles.tabularNum,
                      {
                        fontWeight: "700",
                        color: isSelected ? palette.onTint : palette.text,
                      },
                    ]}
                  >
                    {dayNum}
                  </ThemedText>
                  <View
                    style={[
                      styles.dayDot,
                      {
                        backgroundColor: isSelected
                          ? palette.onTint
                          : hasLog
                            ? palette.accent
                            : "transparent",
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Bento Telemetry Card: Calorie Ring + Macro Pills */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.ringRow}>
            <View style={styles.sideStat}>
              <View style={styles.statIconLabel}>
                <PlatformIcon
                  sf="flag.fill"
                  material="flag"
                  size={13}
                  color={palette.textMuted}
                />
                <ThemedText variant="caption">Target</ThemedText>
              </View>
              <ThemedText variant="title" style={styles.tabularNum}>
                {profile.dailyCalories}
              </ThemedText>
              <ThemedText variant="caption">kkal</ThemedText>
            </View>

            <CalorieRing
              consumed={summary.totalCalories}
              target={profile.dailyCalories}
              size={160}
              strokeWidth={12}
            />

            <View style={styles.sideStat}>
              <View style={styles.statIconLabel}>
                <PlatformIcon
                  sf="flame.fill"
                  material="local-fire-department"
                  size={13}
                  color={palette.streak}
                />
                <ThemedText variant="caption">Masuk</ThemedText>
              </View>
              <ThemedText
                variant="title"
                style={[styles.tabularNum, { color: palette.streak }]}
              >
                {summary.totalCalories}
              </ThemedText>
              <ThemedText variant="caption">kkal</ThemedText>
            </View>
          </View>

          <View style={styles.macrosRow}>
            <MacroBentoTile
              label="Protein"
              sf="dumbbell.fill"
              material="fitness-center"
              current={summary.totalProteinG}
              target={profile.targetProteinG}
              color={palette.protein}
            />
            <MacroBentoTile
              label="Karbo"
              sf="leaf.fill"
              material="grain"
              current={summary.totalCarbsG}
              target={profile.targetCarbsG}
              color={palette.carbs}
            />
            <MacroBentoTile
              label="Lemak"
              sf="drop.fill"
              material="water-drop"
              current={summary.totalFatG}
              target={profile.targetFatG}
              color={palette.fat}
            />
          </View>
        </View>

        {/* Compact Water Bento Card */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.rowBetween}>
            <View style={styles.rowIconLabel}>
              <PlatformIcon
                sf="drop.fill"
                material="water-drop"
                size={18}
                color={palette.water}
              />
              <ThemedText variant="headline">Hidrasi</ThemedText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Atur jumlah air minum kustom"
              onPress={() => {
                triggerSelectionHaptic();
                setShowHydrationModal(true);
              }}
              style={({ pressed }) => [
                styles.waterTotalTap,
                pressed && styles.btnPressed,
              ]}
            >
              <ThemedText variant="subhead" style={styles.tabularNum}>
                {waterMl}/{profile.dailyWaterMl} ml · {waterPct}%
              </ThemedText>
              <PlatformIcon
                sf="pencil"
                material="edit"
                size={12}
                color={palette.water}
              />
            </Pressable>
          </View>
          <ProgressBar
            value={waterMl}
            max={profile.dailyWaterMl}
            color={palette.water}
            height={7}
          />
          <View style={styles.waterButtons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kurangi air 250 ml"
              disabled={waterMl <= 0}
              onPress={() => handleWaterAdjust(-250)}
              style={({ pressed }) => [
                styles.waterChipBtn,
                {
                  borderColor: "transparent",
                  opacity: waterMl <= 0 ? 0.42 : 1,
                },
                pressed && styles.btnPressed,
              ]}
            >
              <ThemedText
                variant="caption"
                style={[
                  styles.tabularNum,
                  { color: palette.accentText, fontWeight: "700" },
                ]}
              >
                -250
              </ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => handleWaterAdjust(250)}
              style={({ pressed }) => [
                styles.waterChipBtn,
                styles.flexOne,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
                pressed && styles.btnPressed,
              ]}
            >
              <ThemedText
                variant="caption"
                style={[styles.tabularNum, { fontWeight: "700" }]}
              >
                +250 ml
              </ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => handleWaterAdjust(600)}
              style={({ pressed }) => [
                styles.waterChipBtn,
                styles.flexOne,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
                pressed && styles.btnPressed,
              ]}
            >
              <ThemedText
                variant="caption"
                style={[styles.tabularNum, { fontWeight: "700" }]}
              >
                +600 ml
              </ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Input volume air kustom"
              onPress={() => {
                triggerSelectionHaptic();
                setShowHydrationModal(true);
              }}
              style={({ pressed }) => [
                styles.waterChipBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.water,
                },
                pressed && styles.btnPressed,
              ]}
            >
              <PlatformIcon
                sf="slider.horizontal.3"
                material="tune"
                size={13}
                color={palette.water}
              />
              <ThemedText
                variant="caption"
                style={{ color: palette.water, fontWeight: "700" }}
              >
                Kustom
              </ThemedText>
            </Pressable>
          </View>
        </View>

        {/* Slim Sky Widget Card with Centered Meal CTA */}
        <SwabogaSlimMealWidgetCard
          mealType={currentMealSlot}
          dayPhase={currentDayPhase}
          caloriesConsumed={summary.totalCalories}
          targetCalories={profile.dailyCalories}
          onPress={() => {
            triggerSelectionHaptic();
            router.push({
              pathname: "/add-food",
              params: { meal: currentMealSlot },
            });
          }}
        />

        {/* Navigation Button to Dedicated Jurnal Makan Screen */}
        <Pressable
          accessibilityLabel="Buka Jurnal Makan"
          onPress={() => {
            triggerSelectionHaptic();
            router.push("/food-journal");
          }}
          style={({ pressed }) => [
            styles.journalNavBtn,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
            pressed && styles.btnPressed,
          ]}
        >
          <View style={styles.journalNavLeft}>
            <PlatformIcon
              sf="fork.knife"
              material="restaurant"
              size={20}
              color={palette.accentText}
            />
            <View style={styles.flexOne}>
              <ThemedText variant="headline">Jurnal Makan</ThemedText>
              <ThemedText variant="caption" style={styles.tabularNum}>
                {foodLogs.length > 0
                  ? `${foodLogs.length} item tercatat · ${Math.round(summary.totalCalories)} kkal`
                  : "Lihat sarapan, makan siang, makan malam & camilan"}
              </ThemedText>
            </View>
          </View>

          <PlatformIcon
            sf="chevron.right"
            material="chevron-right"
            size={20}
            color={palette.textMuted}
          />
        </Pressable>
      </ScrollView>

      <HydrationCustomModal
        visible={showHydrationModal}
        currentMl={waterMl}
        targetMl={profile.dailyWaterMl}
        onClose={() => {
          triggerSelectionHaptic();
          setShowHydrationModal(false);
        }}
        onApplyDelta={(deltaMl, mode, amountMl) => {
          setShowHydrationModal(false);
          const msg =
            mode === "add"
              ? `Air minum +${amountMl} ml`
              : `Total air minum diatur ke ${amountMl} ml`;
          handleWaterAdjust(deltaMl, msg);
        }}
      />
    </View>
  );
}

function MacroBentoTile({
  label,
  sf,
  material,
  current,
  target,
  color,
}: {
  label: string;
  sf: "dumbbell.fill" | "leaf.fill" | "drop.fill";
  material: "fitness-center" | "grain" | "water-drop";
  current: number;
  target: number;
  color: string;
}) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        styles.macroTile,
        {
          backgroundColor: palette.surfaceElevated,
          borderColor: palette.border,
        },
      ]}
    >
      <View style={styles.macroTileHead}>
        <PlatformIcon sf={sf} material={material} size={13} color={color} />
        <ThemedText variant="caption" style={{ fontWeight: "600" }}>
          {label}
        </ThemedText>
      </View>
      <ThemedText
        variant="headline"
        style={[styles.tabularNum, { fontSize: 15 }]}
      >
        {Math.round(current)}
        <ThemedText variant="caption">/{target}g</ThemedText>
      </ThemedText>
      <ProgressBar value={current} max={target} color={color} height={5} />
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    position: "relative",
  },
  ambientLayer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
  ambientOrbTop: {
    position: "absolute",
    top: -40,
    right: -70,
    width: 240,
    height: 240,
    borderRadius: radius.full,
  },
  ambientOrbMid: {
    position: "absolute",
    top: 320,
    left: -90,
    width: 210,
    height: 210,
    borderRadius: radius.full,
  },
  scroll: {
    flex: 1,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.sm,
  },
  centeredText: {
    textAlign: "center",
  },
  dateCard: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  dateHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dateTitleWrap: {
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  weekStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.xs,
  },
  dayPill: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
    borderCurve: "continuous",
    gap: 2,
  },
  dayDot: {
    width: 4,
    height: 4,
    borderRadius: radius.full,
  },
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.md,
  },
  ringRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  sideStat: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  statIconLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  macroTileHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  macrosRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  macroTile: {
    flex: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.sm,
    gap: spacing.xs + 2,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowIconLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  waterButtons: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  waterTotalTap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  waterChipBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  flexOne: {
    flex: 1,
  },
  journalNavBtn: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  journalNavLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
  },
  btnPressed: {
    opacity: 0.72,
  },
});
