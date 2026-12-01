import { Link, useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { Button } from "@/components/button";
import { PlatformIcon } from "@/components/platform-icon";
import { ProgressBar } from "@/components/progress-bar";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { colors, radius, spacing, useBrandColors } from "@/theme";
import type { FoodLog, MealType } from "@/types/nutrition";
import { formatDisplayDate, getTodayDateKey, shiftDateKey } from "@/utils/date";
import { MEAL_OPTIONS } from "@/utils/nutrition";

export function DashboardScreen() {
  const router = useRouter();
  const brand = useBrandColors();
  const {
    status,
    errorMessage,
    profile,
    selectedDate,
    setSelectedDate,
    foodLogs,
    waterMl,
    summary,
    refresh,
    deleteFoodLog,
    adjustWater,
  } = useSwaboga();

  if (status === "loading") {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color={brand.accent} />
        <ThemedText variant="subhead">Memuat catatan asupan...</ThemedText>
      </View>
    );
  }

  if (status === "error") {
    return (
      <View style={styles.centerState}>
        <ThemedText variant="headline">Gagal Membuka Data</ThemedText>
        <ThemedText variant="subhead" style={styles.centeredText}>
          {errorMessage ?? "Terjadi kesalahan saat membaca database lokal."}
        </ThemedText>
        <Button title="Coba Lagi" onPress={() => void refresh()} />
      </View>
    );
  }

  if (!profile) {
    return (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={styles.scroll}
        contentContainerStyle={styles.container}
      >
        <View style={[styles.heroCard, { backgroundColor: brand.accentSoft }]}>
          <ThemedText
            variant="caption"
            style={{ color: brand.accentText, fontWeight: "700" }}
          >
            SELAMAT DATANG DI SWABOGA
          </ThemedText>
          <ThemedText variant="title" style={{ color: brand.accentText }}>
            Hitung Kebutuhan Kalori Harian Anda
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.accentText }}>
            Isi profil singkat (usia, tinggi, berat, aktivitas, dan tujuan) agar
            Swaboga dapat memantau target kalori serta protein, karbohidrat, dan
            lemak Anda setiap hari.
          </ThemedText>
          <Button
            title="Atur Profil & Target Kalori"
            onPress={() => router.push("/onboarding")}
            style={{ marginTop: spacing.xs }}
          />
        </View>
      </ScrollView>
    );
  }

  const todayKey = getTodayDateKey();
  const isOverCalories = summary.remainingCalories < 0;
  const remainingAbs = Math.abs(summary.remainingCalories);

  const confirmDelete = (item: FoodLog) => {
    if (Platform.OS === "web") {
      void deleteFoodLog(item.id);
      return;
    }
    Alert.alert(
      "Hapus Catatan",
      `Hapus "${item.foodName}" (${Math.round(item.calories)} kkal)?`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: () => void deleteFoodLog(item.id),
        },
      ]
    );
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {/* Date switcher */}
      <View style={styles.dateBar}>
        <Pressable
          accessibilityLabel="Hari sebelumnya"
          onPress={() => setSelectedDate(shiftDateKey(selectedDate, -1))}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <PlatformIcon sf="chevron.left" material="chevron-left" size={22} />
        </Pressable>

        <Pressable
          onPress={() => setSelectedDate(todayKey)}
          style={styles.dateTitleWrap}
        >
          <ThemedText variant="headline">
            {formatDisplayDate(selectedDate)}
          </ThemedText>
          {selectedDate !== todayKey ? (
            <ThemedText variant="caption" style={{ color: brand.accentText }}>
              Ketuk untuk kembali ke Hari Ini
            </ThemedText>
          ) : null}
        </Pressable>

        <Pressable
          accessibilityLabel="Hari berikutnya"
          onPress={() => setSelectedDate(shiftDateKey(selectedDate, 1))}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <PlatformIcon sf="chevron.right" material="chevron-right" size={22} />
        </Pressable>
      </View>

      {/* Main calorie summary */}
      <View style={styles.card}>
        <View style={styles.calorieTopRow}>
          <View style={styles.calorieStat}>
            <ThemedText variant="caption">Target</ThemedText>
            <ThemedText variant="headline">
              {profile.dailyCalories}
            </ThemedText>
            <ThemedText variant="caption">kkal</ThemedText>
          </View>

          <View style={styles.calorieRemaining}>
            <ThemedText variant="caption">
              {isOverCalories ? "Kelebihan" : "Sisa Hari Ini"}
            </ThemedText>
            <ThemedText
              variant="largeTitle"
              style={{ color: isOverCalories ? brand.danger : brand.accent }}
            >
              {remainingAbs}
            </ThemedText>
            <ThemedText variant="caption">kkal</ThemedText>
          </View>

          <View style={styles.calorieStat}>
            <ThemedText variant="caption">Masuk</ThemedText>
            <ThemedText variant="headline">{summary.totalCalories}</ThemedText>
            <ThemedText variant="caption">kkal</ThemedText>
          </View>
        </View>

        <ProgressBar
          value={summary.totalCalories}
          max={profile.dailyCalories}
          color={isOverCalories ? brand.danger : brand.accent}
          height={10}
        />

        {/* Macros */}
        <View style={styles.macrosRow}>
          <MacroStat
            label="Protein"
            current={summary.totalProteinG}
            target={profile.targetProteinG}
            color={brand.protein}
          />
          <MacroStat
            label="Karbo"
            current={summary.totalCarbsG}
            target={profile.targetCarbsG}
            color={brand.carbs}
          />
          <MacroStat
            label="Lemak"
            current={summary.totalFatG}
            target={profile.targetFatG}
            color={brand.fat}
          />
        </View>
      </View>

      {/* Water tracker */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={styles.rowIconLabel}>
            <PlatformIcon
              sf="drop.fill"
              material="water-drop"
              size={18}
              color={brand.water}
            />
            <ThemedText variant="headline">Air Minum</ThemedText>
          </View>
          <ThemedText variant="subhead">
            {waterMl} / {profile.dailyWaterMl} ml
          </ThemedText>
        </View>
        <ProgressBar
          value={waterMl}
          max={profile.dailyWaterMl}
          color={brand.water}
          height={8}
        />
        <View style={styles.waterButtons}>
          <Button
            title="-250 ml"
            variant="ghost"
            size="sm"
            disabled={waterMl <= 0}
            onPress={() => void adjustWater(-250)}
          />
          <Button
            title="+250 ml"
            variant="secondary"
            size="sm"
            onPress={() => void adjustWater(250)}
            style={styles.flexOne}
          />
          <Button
            title="+500 ml"
            variant="secondary"
            size="sm"
            onPress={() => void adjustWater(500)}
            style={styles.flexOne}
          />
        </View>
      </View>

      {/* Meals list */}
      <View style={styles.section}>
        <View style={styles.rowBetween}>
          <ThemedText variant="headline">Catatan Makanan</ThemedText>
          <View style={styles.actionPills}>
            <Link href="/food-scanner" asChild>
              <Pressable
                accessibilityLabel="Pindai Foto Makanan"
                style={({ pressed }) => [
                  styles.quickAddPill,
                  { backgroundColor: brand.accentSoft },
                  pressed && styles.pressed,
                ]}
              >
                <PlatformIcon
                  sf="camera.fill"
                  material="photo-camera"
                  size={16}
                  color={brand.accentText}
                />
                <ThemedText
                  variant="caption"
                  style={{ color: brand.accentText, fontWeight: "600" }}
                >
                  Foto
                </ThemedText>
              </Pressable>
            </Link>
            <Link href="/barcode-scanner" asChild>
              <Pressable
                accessibilityLabel="Scan Barcode"
                style={({ pressed }) => [
                  styles.quickAddPill,
                  { backgroundColor: brand.accentSoft },
                  pressed && styles.pressed,
                ]}
              >
                <PlatformIcon
                  sf="barcode.viewfinder"
                  material="qr-code-scanner"
                  size={16}
                  color={brand.accentText}
                />
                <ThemedText
                  variant="caption"
                  style={{ color: brand.accentText, fontWeight: "600" }}
                >
                  Barcode
                </ThemedText>
              </Pressable>
            </Link>
            <Link href="/add-food" asChild>
              <Pressable
                style={({ pressed }) => [
                  styles.quickAddPill,
                  { backgroundColor: brand.accent },
                  pressed && styles.pressed,
                ]}
              >
                <PlatformIcon
                  sf="plus"
                  material="add"
                  size={16}
                  color={colors.onTint}
                />
                <ThemedText
                  variant="caption"
                  style={{ color: colors.onTint, fontWeight: "600" }}
                >
                  Catat
                </ThemedText>
              </Pressable>
            </Link>
          </View>
        </View>

        {MEAL_OPTIONS.map((meal) => {
          const items = foodLogs.filter((log) => log.mealType === meal.value);
          const mealCalories = Math.round(
            items.reduce((sum, item) => sum + item.calories, 0)
          );

          return (
            <MealSection
              key={meal.value}
              mealType={meal.value}
              title={meal.label}
              totalCalories={mealCalories}
              items={items}
              onDelete={confirmDelete}
              onAdd={() =>
                router.push({
                  pathname: "/add-food",
                  params: { meal: meal.value },
                })
              }
            />
          );
        })}
      </View>
    </ScrollView>
  );
}

function MacroStat({
  label,
  current,
  target,
  color,
}: {
  label: string;
  current: number;
  target: number;
  color: string;
}) {
  return (
    <View style={styles.macroCol}>
      <View style={styles.rowBetween}>
        <ThemedText variant="caption" style={{ fontWeight: "600" }}>
          {label}
        </ThemedText>
        <ThemedText variant="caption">
          {Math.round(current)}/{target}g
        </ThemedText>
      </View>
      <ProgressBar value={current} max={target} color={color} height={6} />
    </View>
  );
}

function MealSection({
  title,
  totalCalories,
  items,
  onAdd,
  onDelete,
}: {
  mealType: MealType;
  title: string;
  totalCalories: number;
  items: FoodLog[];
  onAdd: () => void;
  onDelete: (item: FoodLog) => void;
}) {
  const brand = useBrandColors();

  return (
    <View style={styles.mealGroup}>
      <View style={styles.mealHeader}>
        <View>
          <ThemedText variant="headline">{title}</ThemedText>
          <ThemedText variant="caption">{totalCalories} kkal</ThemedText>
        </View>
        <Pressable
          onPress={onAdd}
          style={({ pressed }) => [
            styles.addMiniBtn,
            { backgroundColor: brand.accentSoft },
            pressed && styles.pressed,
          ]}
        >
          <PlatformIcon
            sf="plus"
            material="add"
            size={16}
            color={brand.accentText}
          />
          <ThemedText
            variant="caption"
            style={{ color: brand.accentText, fontWeight: "600" }}
          >
            Tambah
          </ThemedText>
        </Pressable>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyRow}>
          <ThemedText variant="caption">Belum ada catatan.</ThemedText>
        </View>
      ) : (
        items.map((item, idx) => (
          <View
            key={item.id}
            style={[
              styles.foodRow,
              idx < items.length - 1 && styles.rowDivider,
            ]}
          >
            <View style={styles.foodInfo}>
              <ThemedText variant="body" style={{ fontWeight: "500" }}>
                {item.foodName}
              </ThemedText>
              <ThemedText variant="caption">
                {item.portionLabel} · P {Math.round(item.proteinG)}g · K{" "}
                {Math.round(item.carbsG)}g · L {Math.round(item.fatG)}g
              </ThemedText>
            </View>

            <View style={styles.foodRight}>
              <ThemedText variant="subhead" style={{ fontWeight: "600" }}>
                {Math.round(item.calories)} kkal
              </ThemedText>
              <Pressable
                accessibilityLabel={`Hapus ${item.foodName}`}
                onPress={() => onDelete(item)}
                style={({ pressed }) => [
                  styles.deleteBtn,
                  pressed && styles.pressed,
                ]}
              >
                <PlatformIcon
                  sf="trash"
                  material="delete-outline"
                  size={18}
                  color={colors.secondaryLabel}
                />
              </Pressable>
            </View>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.systemBackground,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  centerState: {
    flex: 1,
    backgroundColor: colors.systemBackground,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.sm,
  },
  centeredText: {
    textAlign: "center",
  },
  heroCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    gap: spacing.sm,
  },
  dateBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.md,
    borderCurve: "continuous",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  dateTitleWrap: {
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  iconBtn: {
    padding: spacing.sm,
    borderRadius: radius.sm,
  },
  card: {
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.md,
  },
  calorieTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  calorieStat: {
    alignItems: "center",
    minWidth: 72,
  },
  calorieRemaining: {
    alignItems: "center",
  },
  macrosRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  macroCol: {
    flex: 1,
    gap: spacing.xs,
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
    gap: spacing.sm,
    alignItems: "center",
  },
  flexOne: {
    flex: 1,
  },
  section: {
    gap: spacing.sm,
  },
  actionPills: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  quickAddPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.full,
  },
  mealGroup: {
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.md,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  mealHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  addMiniBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
  },
  emptyRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
  },
  foodRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  foodInfo: {
    flex: 1,
    gap: 2,
  },
  foodRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  deleteBtn: {
    padding: spacing.xs,
  },
  pressed: {
    opacity: 0.65,
  },
});
