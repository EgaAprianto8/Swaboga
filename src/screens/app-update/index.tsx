import * as Linking from "expo-linking";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { SectionTitle } from "@/components/controls";
import { Panel, ToggleSwitch } from "@/components/form-controls";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useAppUpdate } from "@/hooks/use-app-update";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { INSTALLED_VERSION } from "@/services/app-update";
import { triggerSelectionHaptic } from "@/utils/haptics";

export function AppUpdateScreen() {
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { available, enabled, checkNow, setEnabled } = useAppUpdate();
  const [busy, setBusy] = useState(false);

  const handleCheck = async () => {
    setBusy(true);
    try {
      const found = await checkNow();
      if (!found) showToast("Kaloop sudah versi terbaru.", "success");
    } catch {
      showToast("Tidak bisa memeriksa versi. Cek koneksi internet.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (next: boolean) => {
    triggerSelectionHaptic();
    const allowed = await setEnabled(next);
    if (!allowed) {
      showToast(
        "Izin notifikasi mati, jadi kabarnya hanya tampil di Beranda.",
        "info"
      );
    }
  };

  const handleDownload = () => {
    if (!available) return;
    Linking.openURL(available.apkUrl).catch(() => {
      showToast("Tidak dapat membuka browser.", "error");
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <SubScreenHeader title="Versi Kaloop" />
      <ScrollView contentContainerStyle={styles.container}>
        <Panel color={available ? undefined : palette.band}>
          <ThemedText variant="section">
            {available ? `${available.version} tersedia` : INSTALLED_VERSION}
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: palette.text }}>
            {available
              ? `Yang terpasang ${INSTALLED_VERSION}. Pasang di atasnya, jangan hapus Kaloop, supaya catatan tetap ada.`
              : "Versi yang terpasang"}
          </ThemedText>
        </Panel>
        {available && available.notes.length > 0 ? (
          <View style={styles.notes}>
            <SectionTitle title="Yang baru" />
            {available.notes.map((note) => (
              <View key={note} style={styles.note}>
                <ThemedText style={{ color: palette.accentText }}>•</ThemedText>
                <ThemedText style={styles.flexOne}>{note}</ThemedText>
              </View>
            ))}
          </View>
        ) : null}
        <Button
          title={available ? "Unduh versi baru" : "Periksa sekarang"}
          variant={available ? "primary" : "secondary"}
          loading={busy}
          onPress={available ? handleDownload : () => void handleCheck()}
        />
        <View style={[styles.toggle, { borderTopColor: palette.separator }]}>
          <View style={styles.flexOne}>
            <ThemedText variant="headline">Kabari versi baru</ThemedText>
            <ThemedText variant="caption">
              Lewat notifikasi dan Beranda
            </ThemedText>
          </View>
          <ToggleSwitch
            label="Kabari versi baru"
            value={enabled}
            onChange={(next) => void handleToggle(next)}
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
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  container: {
    paddingTop: 6,
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 18,
  },
  notes: {
    gap: 8,
  },
  note: {
    flexDirection: "row",
    gap: 10,
  },
  toggle: {
    minHeight: 72,
    borderTopWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
});
