import { useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Platform, ScrollView, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { Panel } from "@/components/form-controls";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { Field } from "@/components/themed-input";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import {
  type ApiKeyService,
  deleteStoredApiKey,
  getStoredApiKey,
  maskApiKey,
  openApiKeyPage,
  saveStoredApiKey,
} from "@/services/api-key-storage";
import { triggerSuccessHaptic } from "@/utils/haptics";

const SERVICES: Record<
  ApiKeyService,
  { title: string; site: string; withoutKey: string }
> = {
  gemini: {
    title: "API key Gemini",
    site: "Google AI Studio",
    withoutKey:
      "Foto makanan butuh key. Tulis makanan dan barcode tetap bisa dipakai.",
  },
  roboflow: {
    title: "API key Roboflow",
    site: "Roboflow",
    withoutKey:
      "Key ini mengukur luas nasi dan lauk di foto supaya beratnya lebih pas.",
  },
};

export function SettingsApiKeyScreen() {
  const params = useLocalSearchParams<{ service?: string }>();
  const service: ApiKeyService =
    params.service === "roboflow" ? "roboflow" : "gemini";
  const { title, site, withoutKey } = SERVICES[service];
  const { palette } = useAppTheme();
  const { showToast } = useToast();

  const [savedApiKey, setSavedApiKey] = useState<string | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  useEffect(() => {
    let active = true;
    getStoredApiKey(service)
      .then((key) => {
        if (active) setSavedApiKey(key);
      })
      .catch(() => {
        // Ignore storage load failure.
      });
    return () => {
      active = false;
    };
  }, [service]);

  const handleSave = async () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      showToast("Tempel key terlebih dahulu.", "error");
      return;
    }
    setSavingKey(true);
    try {
      await saveStoredApiKey(service, trimmed);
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
      await deleteStoredApiKey(service);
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
      <SubScreenHeader title={title} />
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
              : withoutKey}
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
            title={`Ambil key gratis di ${site}`}
            variant="secondary"
            onPress={() => {
              void openApiKeyPage(service).then((ok) => {
                if (!ok) {
                  showToast(`Tidak dapat membuka ${site}.`, "error");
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
