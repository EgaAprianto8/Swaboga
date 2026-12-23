import { useEffect, useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { Panel } from "@/components/form-controls";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { Field } from "@/components/themed-input";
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
      showToast("Tempel key terlebih dahulu.", "error");
      return;
    }
    setSavingKey(true);
    try {
      await saveStoredGeminiApiKey(trimmed);
      triggerSuccessHaptic();
      setSavedApiKey(trimmed);
      setApiKeyInput("");
      showToast("API key tersimpan.", "success");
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
      showToast("API key dihapus.", "info");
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
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <SubScreenHeader title="API key Gemini" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
      >
        <Panel color={savedApiKey ? palette.band : palette.panel}>
          <ThemedText variant="section">
            {savedApiKey ? "Aktif" : "Belum diatur"}
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: palette.text }}>
            {savedApiKey
              ? `${maskApiKey(savedApiKey)} tersimpan hanya di ${Platform.OS === "web" ? "browser" : "HP"} ini.`
              : "Foto makanan butuh key. Tulis makanan dan barcode tetap bisa dipakai."}
          </ThemedText>
        </Panel>
        <View style={styles.field}>
          <Field
            label={savedApiKey ? "Ganti dengan key baru" : "Key"}
            value={apiKeyInput}
            onChangeText={setApiKeyInput}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Tempel key di sini"
          />
        </View>
        <View style={styles.actions}>
          <Button
            title="Simpan key"
            loading={savingKey}
            onPress={() => void handleSave()}
          />
          <Button
            title="Ambil key gratis di Google AI Studio"
            variant="secondary"
            onPress={() => {
              void openGeminiApiKeyPage().then((ok) => {
                if (!ok) {
                  showToast("Tidak dapat membuka aistudio.google.com/apikey.", "error");
                }
              });
            }}
          />
          {savedApiKey ? (
            <Button
              title={`Hapus key dari ${Platform.OS === "web" ? "browser" : "HP"}`}
              variant="danger"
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
  root: {
    flex: 1,
  },
  container: {
    paddingTop: 6,
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 18,
  },
  field: {
    flexDirection: "row",
  },
  actions: {
    gap: 6,
  },
});
