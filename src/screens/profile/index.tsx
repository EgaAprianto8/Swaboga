import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { IconButton } from "@/components/controls";
import { DailyNeeds } from "@/components/daily-needs";
import { MenuRow } from "@/components/form-controls";
import { HeadStatusBar } from "@/components/head-status-bar";
import { ThemedText } from "@/components/themed-text";
import { WeightTracker } from "@/components/weight-tracker";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { ON_HEAD, radius } from "@/theme";
import { formatNumber } from "@/utils/number";
import { ACTIVITY_OPTIONS, GOAL_OPTIONS } from "@/utils/nutrition";
import { describeActiveReminders } from "@/utils/reminders";

export function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const { profile, weeklyStreak, loggedDates, reminderSettings } = useSwaboga();

  if (!profile) {
    return (
      <View style={[styles.empty, { backgroundColor: palette.bg }]}>
        <ThemedText variant="section">Profil belum diisi</ThemedText>
        <ThemedText variant="subhead">
          Isi data tubuh untuk menghitung target kalori harian.
        </ThemedText>
        <Button
          title="Isi profil"
          onPress={() => router.push("/onboarding")}
        />
      </View>
    );
  }

  const facts = [
    {
      label: "Tujuan",
      value: GOAL_OPTIONS.find((item) => item.value === profile.goal)?.label,
    },
    {
      label: "Aktivitas",
      value: ACTIVITY_OPTIONS.find(
        (item) => item.value === profile.activityLevel
      )?.label,
    },
    { label: "Konsistensi", value: `${weeklyStreak} minggu` },
  ];

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <HeadStatusBar />
      <ScrollView keyboardShouldPersistTaps="handled">
        <View
          style={[
            styles.head,
            { backgroundColor: palette.head, paddingTop: insets.top + 10 },
          ]}
        >
          {/* Continues the header colour when the page is pulled down. */}
          <View
            style={[styles.overscroll, { backgroundColor: palette.head }]}
          />
          <View style={styles.titleRow}>
            <ThemedText
              variant="section"
              accessibilityRole="header"
              style={{ color: ON_HEAD.text }}
            >
              Profil
            </ThemedText>
            <IconButton
              icon="sliders"
              label="Pengaturan"
              color={ON_HEAD.text}
              onPress={() => router.push("/settings")}
              style={styles.edge}
            />
          </View>
          <View style={styles.identity}>
            <View style={styles.avatar}>
              <ThemedText style={styles.initial}>
                {profile.name.trim().slice(0, 1).toUpperCase() || "K"}
              </ThemedText>
            </View>
            <View style={styles.flexOne}>
              <ThemedText
                variant="title"
                numberOfLines={1}
                style={{ color: ON_HEAD.text }}
              >
                {profile.name}
              </ThemedText>
              <ThemedText variant="subhead" style={{ color: ON_HEAD.muted }}>
                {profile.gender === "male" ? "Pria" : "Wanita"}, {profile.age}{" "}
                tahun, {formatNumber(profile.heightCm, 1)} cm
              </ThemedText>
            </View>
            <Button
              title="Ubah"
              variant="highlight"
              size="sm"
              onPress={() => router.push("/edit-profile")}
            />
          </View>
          <View style={styles.facts}>
            {facts.map((fact) => (
              <View key={fact.label} style={styles.flexOne}>
                <ThemedText variant="caption" style={{ color: ON_HEAD.muted }}>
                  {fact.label}
                </ThemedText>
                <ThemedText
                  style={{ color: ON_HEAD.text, fontWeight: "700" }}
                >
                  {fact.value}
                </ThemedText>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.body}>
          <WeightTracker profile={profile} />
          <DailyNeeds profile={profile} />
          <View>
            <MenuRow
              icon="chart"
              title="Riwayat"
              status={`${formatNumber(loggedDates.length)} hari tercatat`}
              onPress={() => router.push("/calendar")}
            />
            <MenuRow
              icon="bell"
              title="Pengingat makan"
              status={describeActiveReminders(reminderSettings)}
              onPress={() => router.push("/settings-reminders")}
            />
            <MenuRow
              icon="sliders"
              title="Pengaturan"
              status="API key, widget, tampilan"
              onPress={() => router.push("/settings")}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  empty: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
    gap: 14,
  },
  overscroll: {
    position: "absolute",
    top: -400,
    left: 0,
    right: 0,
    height: 400,
  },
  head: {
    paddingHorizontal: 20,
    paddingBottom: 22,
  },
  titleRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  edge: {
    marginRight: -10,
  },
  identity: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    backgroundColor: ON_HEAD.highlight,
    alignItems: "center",
    justifyContent: "center",
  },
  initial: {
    color: ON_HEAD.onHighlight,
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "800",
  },
  facts: {
    marginTop: 20,
    flexDirection: "row",
    gap: 10,
  },
  body: {
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: 28,
    gap: 26,
  },
});
