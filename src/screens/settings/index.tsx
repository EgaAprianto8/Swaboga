import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { SectionTitle, Segmented } from "@/components/controls";
import { MenuRow } from "@/components/form-controls";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { useCloudBackup } from "@/hooks/use-cloud-backup";
import { useAppUpdate } from "@/hooks/use-app-update";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { getStoredApiKey } from "@/services/api-key-storage";
import { APP_UPDATES_SUPPORTED, INSTALLED_VERSION } from "@/services/app-update";
import { CLOUD_BACKUP_SUPPORTED } from "@/services/cloud-backup";
import { formatNumber } from "@/utils/number";
import { describeActiveReminders } from "@/utils/reminders";

export function SettingsHubScreen() {
  const router = useRouter();
  const { mode, palette, setThemeMode } = useAppTheme();
  const { profile, reminderSettings } = useSwaboga();
  const { available } = useAppUpdate();
  const { email, linked, problem } = useCloudBackup();
  const [activeKeys, setActiveKeys] = useState({ gemini: false, roboflow: false });

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([getStoredApiKey("gemini"), getStoredApiKey("roboflow")])
        .then(([gemini, roboflow]) => {
          if (active) {
            setActiveKeys({
              gemini: Boolean(gemini),
              roboflow: Boolean(roboflow),
            });
          }
        })
        .catch(() => {
          // The rows then show the keys as not set, which is safe.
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
          {CLOUD_BACKUP_SUPPORTED ? (
            <MenuRow
              icon="cloud"
              title="Akun dan cadangan"
              status={
                problem
                  ? "Cadangan gagal, ketuk untuk melihat"
                  : linked && email
                    ? email
                    : email
                      ? "Pilih data yang dipakai"
                      : "Belum masuk"
              }
              onPress={() => router.push("/account")}
            />
          ) : null}
          <MenuRow
            icon="key"
            title="API key Gemini"
            status={activeKeys.gemini ? "Aktif" : "Belum diatur"}
            onPress={() => router.push("/settings-api-key")}
          />
          <MenuRow
            icon="key"
            title="API key Roboflow"
            status={activeKeys.roboflow ? "Aktif" : "Belum diatur"}
            onPress={() => router.push("/settings-api-key?service=roboflow")}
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
          {APP_UPDATES_SUPPORTED ? (
            <MenuRow
              icon="download"
              title="Versi Kaloop"
              status={
                available ? `${available.version} tersedia` : INSTALLED_VERSION
              }
              onPress={() => router.push("/app-update")}
            />
          ) : null}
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
