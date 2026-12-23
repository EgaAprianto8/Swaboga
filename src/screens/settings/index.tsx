import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { SectionTitle, Segmented } from "@/components/controls";
import { MenuRow } from "@/components/form-controls";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { getStoredGeminiApiKey } from "@/services/api-key-storage";
import { formatNumber } from "@/utils/number";
import { describeActiveReminders } from "@/utils/reminders";

export function SettingsHubScreen() {
  const router = useRouter();
  const { mode, palette, setThemeMode } = useAppTheme();
  const { profile, reminderSettings } = useSwaboga();
  const [hasApiKey, setHasApiKey] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getStoredGeminiApiKey()
        .then((key) => {
          if (active) setHasApiKey(Boolean(key));
        })
        .catch(() => {
          // The row then shows the key as not set, which is safe.
        });
      return () => {
        active = false;
      };
    }, [])
  );

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <SubScreenHeader title="Pengaturan" />
      <ScrollView contentContainerStyle={styles.container}>
        <View>
          <MenuRow
            icon="user"
            title="Profil dan target"
            status={
              profile
                ? `${formatNumber(profile.dailyCalories)} kkal, target ${formatNumber(profile.targetWeightKg, 1)} kg`
                : "Belum diatur"
            }
            onPress={() => router.push(profile ? "/edit-profile" : "/onboarding")}
          />
          <MenuRow
            icon="key"
            title="API key Gemini"
            status={hasApiKey ? "Aktif" : "Belum diatur"}
            onPress={() => router.push("/settings-api-key")}
          />
          <MenuRow
            icon="widget"
            title="Widget layar utama"
            status="Pratinjau tampilan"
            onPress={() => router.push("/settings-widget")}
          />
          <MenuRow
            icon="bell"
            title="Pengingat makan"
            status={describeActiveReminders(reminderSettings)}
            onPress={() => router.push("/settings-reminders")}
          />
        </View>
        <View>
          <SectionTitle title="Tampilan" />
          <Segmented
            options={[
              { value: "light", label: "Terang" },
              { value: "dark", label: "Gelap" },
            ]}
            value={mode}
            onChange={setThemeMode}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  container: {
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 16,
  },
});
