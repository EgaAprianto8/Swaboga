import { useEffect, useState } from "react";
import { Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";

import { Button } from "@/components/button";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import {
  deleteStoredGeminiApiKey,
  getStoredGeminiApiKey,
  maskApiKey,
  openGeminiApiKeyPage,
  saveStoredGeminiApiKey,
} from "@/services/api-key-storage";
import { radius, spacing } from "@/theme";
import { triggerSuccessHaptic } from "@/utils/haptics";

export function SettingsApiKeyScreen() {
  const { palette } = useAppTheme();
  const { showToast } = useToast();

  const [savedApiKey, setSavedApiKey] = useState<string | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  useEffect(() => {
    let active = true;
    getStoredGeminiApiKey()
      .then((key) => {
        if (active) setSavedApiKey(key);
      })
      .catch(() => {
        // Ignore storage load failure.
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      showToast("Masukkan Gemini API key terlebih dahulu.", "error");
      return;
    }
    setSavingKey(true);
    try {
      await saveStoredGeminiApiKey(trimmed);
      triggerSuccessHaptic();
      setSavedApiKey(trimmed);
      setApiKeyInput("");
      showToast("API key Gemini tersimpan aman.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan API key.",
        "error"
      );
    } finally {
      setSavingKey(false);
    }
  };

  const handleDelete = async () => {
    setSavingKey(true);
    try {
      await deleteStoredGeminiApiKey();
      setSavedApiKey(null);
      showToast("API key dihapus dari perangkat.", "info");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menghapus API key.",
        "error"
      );
    } finally {
      setSavingKey(false);
    }
  };

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      <SubScreenHeader
        title="API Key Gemini"
        subtitle="Untuk analisis foto & teks bebas berbasis AI"
      />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.flexOne}
        contentContainerStyle={styles.container}
      >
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
            <ThemedText variant="headline">Status Kunci API</ThemedText>
            <ThemedText
              variant="caption"
              style={{
                color: savedApiKey ? palette.accentText : palette.textSubtle,
                fontWeight: "700",
              }}
            >
              {savedApiKey ? "Aktif" : "Belum diatur"}
            </ThemedText>
          </View>

          <ThemedText variant="caption">
            {savedApiKey
              ? `Tersimpan lokal: ${maskApiKey(savedApiKey)} (${Platform.OS === "web" ? "browser" : "perangkat"}).`
              : "Ambil kunci gratis di Google AI Studio. Tanpa kunci pun pencatatan makanan tetap berjalan otomatis dengan basis data lokal."}
          </ThemedText>

          <Button
            title="Buka Google AI Studio (Ambil API Key) ↗"
            variant="secondary"
            size="sm"
            onPress={() => {
              void openGeminiApiKeyPage().then((ok) => {
                if (!ok) {
                  showToast("Tidak dapat membuka aistudio.google.com/apikey.", "error");
                }
              });
            }}
          />

          <TextInput
            value={apiKeyInput}
            onChangeText={setApiKeyInput}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={
              savedApiKey ? "Tempel key baru untuk mengganti..." : "AIza... atau AQ..."
            }
            placeholderTextColor={palette.textSubtle}
            style={[
              styles.input,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
                color: palette.text,
              },
            ]}
          />

          <Button
            title="Simpan API Key"
            loading={savingKey}
            onPress={() => void handleSave()}
          />

          {savedApiKey ? (
            <Button
              title="Hapus Key dari Perangkat"
              variant="danger"
              size="sm"
              disabled={savingKey}
              onPress={() => void handleDelete()}
            />
          ) : null}
        </View>
      </ScrollView>
    </View>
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
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm + 2,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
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
