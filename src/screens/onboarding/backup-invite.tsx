import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { BackHandler, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { Icon } from "@/components/icon";
import { StickyFooter } from "@/components/sticky-footer";
import { ThemedText } from "@/components/themed-text";
import { useCloudBackup } from "@/hooks/use-cloud-backup";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { readCloudBackupState, signIn } from "@/services/cloud-backup";
import { triggerSuccessHaptic } from "@/utils/haptics";

/** Shown once after the first profile is saved. Signing in stays optional. */
export function BackupInvite() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { run } = useCloudBackup();
  const [busy, setBusy] = useState(false);

  // The profile is saved already, so Android's back button means "later".
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!busy) router.replace("/");
        return true;
      }
    );
    return () => subscription.remove();
  }, [busy, router]);

  const handleSignIn = async () => {
    setBusy(true);
    try {
      const signedIn = await run(signIn);
      if (!signedIn) return;
      const { linked } = await readCloudBackupState();
      if (linked) {
        triggerSuccessHaptic();
        showToast("Cadangan aktif.", "success");
        router.replace("/");
      } else {
        // The account already has a backup, so the user chooses there. Beranda
        // goes underneath, so Android's back button does not close the app.
        router.replace("/");
        router.push("/account");
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal masuk. Coba lagi.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 40 },
        ]}
      >
        <View style={[styles.badge, { backgroundColor: palette.band }]}>
          <Icon name="cloud" size={72} color={palette.accentText} />
        </View>
        <ThemedText variant="largeTitle" accessibilityRole="header">
          Amankan catatan Anda
        </ThemedText>
        <ThemedText style={{ color: palette.textMuted }}>
          Masuk supaya catatan tersimpan otomatis dan bisa dipulihkan di HP baru.
          Foto dan API key tidak ikut disimpan.
        </ThemedText>
      </ScrollView>
      <StickyFooter>
        <Button
          title="Masuk dengan Google"
          loading={busy}
          onPress={() => void handleSignIn()}
        />
        <Button
          title="Nanti saja"
          variant="ghost"
          disabled={busy}
          onPress={() => router.replace("/")}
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
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 16,
  },
  badge: {
    width: 160,
    height: 160,
    marginBottom: 16,
    borderRadius: 80,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
  },
});
