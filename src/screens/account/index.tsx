import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { Panel } from "@/components/form-controls";
import { Sheet } from "@/components/sheet";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useCloudBackup } from "@/hooks/use-cloud-backup";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import {
  backUpNow,
  deleteCloudAccount,
  findBackup,
  replaceBackup,
  restoreBackup,
  signIn,
  signOut,
} from "@/services/cloud-backup";
import type { RemoteBackup } from "@/utils/backup-engine";
import { formatDateTime } from "@/utils/date";
import { triggerSuccessHaptic } from "@/utils/haptics";

type Confirmation = "restore" | "replace" | "delete";

const CONFIRMATIONS: Record<
  Confirmation,
  { title: string; body: string; action: string }
> = {
  restore: {
    title: "Ganti catatan di HP ini?",
    body: "Catatan yang sekarang ada di HP ini dihapus dan diganti isi cadangan.",
    action: "Pulihkan",
  },
  replace: {
    title: "Timpa cadangan?",
    body: "Cadangan di akun ini dihapus dan diganti catatan dari HP ini.",
    action: "Timpa cadangan",
  },
  delete: {
    title: "Hapus akun dan cadangan?",
    body: "Cadangan dan akun Kaloop Anda dihapus dari server. Catatan di HP ini tetap ada. Google akan meminta Anda memilih akun sekali lagi.",
    action: "Hapus",
  },
};

export function AccountScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const { profile, loggedDates, refresh } = useSwaboga();
  const { email, linked, lastBackupAt, problem, run } = useCloudBackup();

  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const [found, setFound] = useState<
    RemoteBackup | null | "checking" | "failed"
  >("checking");
  const [attempt, setAttempt] = useState(0);
  const needsChoice = email !== null && !linked;

  const perform = async <T,>(
    action: () => Promise<T>,
    onDone: (result: T) => void | Promise<void>
  ) => {
    setConfirming(null);
    setBusy(true);
    try {
      await onDone(await run(action));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Cadangan gagal. Coba lagi.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!needsChoice) return;
    let active = true;
    setFound("checking");
    run(findBackup)
      .then((backup) => {
        if (active) setFound(backup);
      })
      .catch(() => {
        if (active) setFound("failed");
      });
    return () => {
      active = false;
    };
  }, [attempt, needsChoice, run]);

  const restore = () =>
    perform(restoreBackup, async () => {
      await refresh();
      triggerSuccessHaptic();
      showToast("Catatan sudah dipulihkan.", "success");
      router.dismissTo("/");
    });
  const replace = (seen: RemoteBackup | null) =>
    perform(
      async () => {
        try {
          await replaceBackup(seen);
        } catch (err) {
          // The backup may have changed since it was shown.
          setAttempt((current) => current + 1);
          throw err;
        }
      },
      () => showToast("Cadangan tersimpan.", "success")
    );
  const remove = () =>
    perform(deleteCloudAccount, (deleted) => {
      if (deleted) showToast("Akun dan cadangan dihapus.", "info");
    });

  const hasLocalData = profile !== null || loggedDates.length > 0;
  const confirmation = confirming ? CONFIRMATIONS[confirming] : null;

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <SubScreenHeader title="Akun dan cadangan" />
      <ScrollView contentContainerStyle={styles.container}>
        {email === null ? (
          <>
            <Panel>
              <ThemedText variant="section">Belum masuk</ThemedText>
              <ThemedText variant="subhead" style={{ color: palette.text }}>
                Masuk supaya catatan tersimpan otomatis dan bisa dipulihkan di HP
                baru. Foto dan API key tidak ikut disimpan.
              </ThemedText>
            </Panel>
            <Button
              title="Masuk dengan Google"
              loading={busy}
              onPress={() => void perform(signIn, () => {})}
            />
          </>
        ) : needsChoice ? (
          found === "checking" ? (
            <ActivityIndicator color={palette.accent} style={styles.loading} />
          ) : found === "failed" ? (
            <>
              <Panel>
                <ThemedText variant="section">
                  Cadangan tidak bisa diperiksa
                </ThemedText>
                <ThemedText variant="subhead" style={{ color: palette.text }}>
                  Cek internet, lalu coba lagi. Belum ada yang diubah.
                </ThemedText>
              </Panel>
              <Button
                title="Coba lagi"
                onPress={() => setAttempt((current) => current + 1)}
              />
            </>
          ) : (
            <>
              <Panel>
                <ThemedText variant="section">
                  {found ? "Cadangan ditemukan" : "Cadangan belum aktif"}
                </ThemedText>
                <ThemedText variant="subhead" style={{ color: palette.text }}>
                  {found
                    ? `${email}, tersimpan ${formatDateTime(new Date(found.savedAt))}`
                    : email}
                </ThemedText>
              </Panel>
              <View style={styles.actions}>
                {found ? (
                  <Button
                    title="Pulihkan ke HP ini"
                    loading={busy}
                    onPress={() =>
                      hasLocalData ? setConfirming("restore") : void restore()
                    }
                  />
                ) : null}
                <Button
                  title={found ? "Pakai catatan HP ini" : "Cadangkan sekarang"}
                  variant={found ? "secondary" : "primary"}
                  disabled={busy}
                  onPress={() =>
                    found ? setConfirming("replace") : void replace(null)
                  }
                />
                <Button
                  title="Keluar"
                  variant="ghost"
                  disabled={busy}
                  onPress={() => void perform(signOut, () => {})}
                />
              </View>
            </>
          )
        ) : (
          <>
            <Panel color={problem ? undefined : palette.band}>
              <ThemedText variant="section">
                {problem ? "Cadangan gagal" : "Cadangan aktif"}
              </ThemedText>
              {problem ? <ThemedText>{problem}</ThemedText> : null}
              <ThemedText variant="subhead" style={{ color: palette.text }}>
                {email}
                {lastBackupAt
                  ? `, terakhir ${formatDateTime(new Date(lastBackupAt))}`
                  : ""}
              </ThemedText>
            </Panel>
            <View style={styles.actions}>
              <Button
                title="Cadangkan sekarang"
                loading={busy}
                onPress={() =>
                  void perform(backUpNow, () =>
                    showToast("Cadangan tersimpan.", "success")
                  )
                }
              />
              <Button
                title="Keluar"
                variant="secondary"
                disabled={busy}
                onPress={() => void perform(signOut, () => {})}
              />
              <Button
                title="Hapus akun dan cadangan"
                variant="danger"
                disabled={busy}
                onPress={() => setConfirming("delete")}
              />
            </View>
          </>
        )}
      </ScrollView>
      <Sheet
        visible={confirmation !== null}
        title={confirmation?.title ?? ""}
        onClose={() => setConfirming(null)}
      >
        <ThemedText>{confirmation?.body}</ThemedText>
        <View style={styles.actions}>
          <Button
            title={confirmation?.action ?? ""}
            onPress={() => {
              if (confirming === "restore") void restore();
              else if (confirming === "replace" && typeof found === "object") {
                void replace(found);
              }
              else if (confirming === "delete") void remove();
            }}
          />
          <Button
            title="Batal"
            variant="ghost"
            onPress={() => setConfirming(null)}
          />
        </View>
      </Sheet>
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
    paddingBottom: 32,
    gap: 18,
  },
  loading: {
    marginTop: 40,
  },
  actions: {
    gap: 6,
  },
});
