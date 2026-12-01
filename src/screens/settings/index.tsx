import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { PlatformIcon } from "@/components/platform-icon";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { getStoredGeminiApiKey } from "@/services/api-key-storage";
import { radius, spacing } from "@/theme";
import { triggerSelectionHaptic } from "@/utils/haptics";

export function SettingsHubScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { profile, reminderSettings, widgetSnapshot } = useSwaboga();
  const [hasApiKey, setHasApiKey] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getStoredGeminiApiKey()
        .then((key) => {
          if (active) setHasApiKey(Boolean(key));
        })
        .catch(() => {
          // Ignore non-critical storage read issue.
        });
      return () => {
        active = false;
      };
    }, [])
  );

  const activeRemindersCount = reminderSettings.schedules.filter(
    (s) => s.enabled
  ).length;
  const phaseLabel =
    widgetSnapshot.dayPhase === "pagi"
      ? "Pagi"
      : widgetSnapshot.dayPhase === "siang"
        ? "Siang"
        : "Malam";

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      <SubScreenHeader
        title="Pengaturan"
        subtitle="Target, API Key, Widget & Pengingat"
      />

      <ScrollView
        style={styles.flexOne}
        contentContainerStyle={styles.container}
      >
        {/* Top Priority Action: Atur Ulang Profil & Target */}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            triggerSelectionHaptic();
            router.push(profile ? "/edit-profile" : "/onboarding");
          }}
          style={({ pressed }) => [
            styles.primaryActionCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.accent,
            },
            pressed && styles.pressed,
          ]}
        >
          <View
            style={[
              styles.iconBox,
              { backgroundColor: palette.accentSoft },
            ]}
          >
            <PlatformIcon
              sf="target"
              material="tune"
              size={20}
              color={palette.accentText}
            />
          </View>
          <View style={styles.flexOne}>
            <ThemedText variant="headline">
              Ubah Profil & Hitung Ulang Target
            </ThemedText>
            <ThemedText variant="caption" style={styles.tabularNum}>
              {profile
                ? `${profile.name} · ${profile.dailyCalories} kkal · Target ${profile.targetWeightKg} kg`
                : "Atur profil & kebutuhan kalori harian"}
            </ThemedText>
          </View>
          <PlatformIcon
            sf="chevron.right"
            material="chevron-right"
            size={20}
            color={palette.accentText}
          />
        </Pressable>

        {/* Sub-menu buttons inside Settings */}
        <View
          style={[
            styles.menuGroup,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <SettingsMenuRow
            title="API Key Gemini"
            statusText={hasApiKey ? "Aktif" : "Belum diatur"}
            sf="key.fill"
            material="vpn-key"
            onPress={() => router.push("/settings-api-key")}
          />

          <View
            style={[styles.divider, { backgroundColor: palette.separator }]}
          />

          <SettingsMenuRow
            title="Widget Layar Utama"
            statusText={`Pratinjau ${phaseLabel}`}
            sf="square.grid.2x2.fill"
            material="widgets"
            onPress={() => router.push("/settings-widget")}
          />

          <View
            style={[styles.divider, { backgroundColor: palette.separator }]}
          />

          <SettingsMenuRow
            title="Pengingat Makan"
            statusText={
              reminderSettings.enabled
                ? `${activeRemindersCount} jadwal aktif`
                : "Nonaktif"
            }
            sf="bell.badge.fill"
            material="notifications-active"
            onPress={() => router.push("/settings-reminders")}
          />
        </View>
      </ScrollView>
    </View>
  );
}

function SettingsMenuRow({
  title,
  statusText,
  sf,
  material,
  onPress,
}: {
  title: string;
  statusText: string;
  sf: "key.fill" | "square.grid.2x2.fill" | "bell.badge.fill";
  material: "vpn-key" | "widgets" | "notifications-active";
  onPress: () => void;
}) {
  const { palette } = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        triggerSelectionHaptic();
        onPress();
      }}
      style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.iconBox,
          { backgroundColor: palette.surfaceElevated },
        ]}
      >
        <PlatformIcon
          sf={sf}
          material={material}
          size={18}
          color={palette.text}
        />
      </View>
      <View style={styles.flexOne}>
        <ThemedText variant="subhead" style={{ fontWeight: "700" }}>
          {title}
        </ThemedText>
        <ThemedText variant="caption">{statusText}</ThemedText>
      </View>
      <PlatformIcon
        sf="chevron.right"
        material="chevron-right"
        size={19}
        color={palette.textSubtle}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
  },
  primaryActionCard: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
  },
  menuGroup: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    overflow: "hidden",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.md + 38 + spacing.sm + 4,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  pressed: {
    opacity: 0.72,
  },
});
