import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { ErrorNote } from "@/components/controls";
import { Field } from "@/components/themed-input";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import {
  openGeminiApiKeyPage,
  saveStoredGeminiApiKey,
} from "@/services/api-key-storage";
import { radius } from "@/theme";
import { triggerSuccessHaptic } from "@/utils/haptics";

/** Asks for the Gemini key at the moment a photo needs it. */
export function ApiKeyCard({ onSaved }: { onSaved: (key: string) => void }) {
  const { palette } = useAppTheme();
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const save = async () => {
    const key = text.trim();
    if (!key) {
      setErrorText("Tempel key terlebih dahulu.");
      return;
    }
    setSaving(true);
    setErrorText(null);
    try {
      await saveStoredGeminiApiKey(key);
      triggerSuccessHaptic();
      onSaved(key);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : "Gagal menyimpan key.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: palette.bg }]}>
      <ThemedText variant="section">Foto butuh API key Gemini</ThemedText>
      <View style={styles.row}>
        <Field
          accessibilityLabel="API key Gemini"
          placeholder="Tempel key di sini"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          value={text}
          onChangeText={(next) => {
            setErrorText(null);
            setText(next);
          }}
        />
      </View>
      {errorText ? <ErrorNote message={errorText} /> : null}
      <Button
        title="Simpan key"
        size="sm"
        loading={saving}
        onPress={() => void save()}
      />
      <Button
        title="Ambil key gratis di Google AI Studio"
        variant="ghost"
        size="sm"
        onPress={() => void openGeminiApiKeyPage()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    padding: 18,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    gap: 12,
  },
  row: {
    flexDirection: "row",
  },
});
