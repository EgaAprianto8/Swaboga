import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";

import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import {
  deleteStoredGeminiApiKey,
  getStoredGeminiApiKey,
  maskApiKey,
  saveStoredGeminiApiKey,
} from "@/services/api-key-storage";
import { colors, radius, spacing, useBrandColors } from "@/theme";
import { ACTIVITY_OPTIONS, GOAL_OPTIONS } from "@/utils/nutrition";

export function ProfileScreen() {
  const router = useRouter();
  const brand = useBrandColors();
  const { profile, logWeight } = useSwaboga();

  const [weightInput, setWeightInput] = useState(
    profile ? String(profile.weightKg) : ""
  );
  const [savingWeight, setSavingWeight] = useState(false);
  const [weightFeedback, setWeightFeedback] = useState<string | null>(null);

  const [savedApiKey, setSavedApiKey] = useState<string | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setWeightInput(String(profile.weightKg));
    }
  }, [profile]);

  useEffect(() => {
    let active = true;
    (async () => {
      const stored = await getStoredGeminiApiKey();
      if (active) {
        setSavedApiKey(stored);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveApiKey = async () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setKeyFeedback("Masukkan Gemini API key terlebih dahulu.");
      return;
    }
    setSavingKey(true);
    setKeyFeedback(null);
    try {
      await saveStoredGeminiApiKey(trimmed);
      setSavedApiKey(trimmed);
      setApiKeyInput("");
      setKeyFeedback("API key tersimpan aman di perangkat.");
    } catch (err) {
      setKeyFeedback(
        err instanceof Error ? err.message : "Gagal menyimpan API key."
      );
    } finally {
      setSavingKey(false);
    }
  };

  const handleDeleteApiKey = async () => {
    setSavingKey(true);
    setKeyFeedback(null);
    try {
      await deleteStoredGeminiApiKey();
      setSavedApiKey(null);
      setKeyFeedback("API key dihapus dari perangkat.");
    } catch (err) {
      setKeyFeedback(
        err instanceof Error ? err.message : "Gagal menghapus API key."
      );
    } finally {
      setSavingKey(false);
    }
  };

  const apiKeyCard = (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <ThemedText variant="headline">Pemindai Foto (Gemini Key)</ThemedText>
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: savedApiKey
                ? brand.accentSoft
                : colors.systemBackground,
            },
          ]}
        >
          <ThemedText
            variant="caption"
            style={{
              color: savedApiKey ? brand.accentText : colors.secondaryLabel,
              fontWeight: "600",
            }}
          >
            {savedApiKey ? "Aktif" : "Belum Diatur"}
          </ThemedText>
        </View>
      </View>

      <ThemedText variant="caption">
        {savedApiKey
          ? `Tersimpan: ${maskApiKey(savedApiKey)} (${Platform.OS === "web" ? "localStorage browser" : "SecureStore perangkat"}).`
          : "Tempel API key gratis dari Google AI Studio (aistudio.google.com) untuk mengaktifkan fitur foto makanan."}
      </ThemedText>

      <View style={styles.weightFormRow}>
        <TextInput
          value={apiKeyInput}
          onChangeText={setApiKeyInput}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={savedApiKey ? "Ganti dengan key baru..." : "AIza..."}
          placeholderTextColor={colors.secondaryLabel}
          style={[styles.input, styles.flexOne]}
        />
        <Button
          title="Simpan"
          loading={savingKey}
          onPress={() => void handleSaveApiKey()}
        />
      </View>

      {savedApiKey ? (
        <Button
          title="Hapus Key dari Perangkat"
          variant="danger"
          size="sm"
          disabled={savingKey}
          onPress={() => void handleDeleteApiKey()}
        />
      ) : null}

      {keyFeedback ? (
        <ThemedText variant="caption" style={{ color: brand.accentText }}>
          {keyFeedback}
        </ThemedText>
      ) : null}
    </View>
  );

  if (!profile) {
    return (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        style={styles.scroll}
        contentContainerStyle={styles.container}
      >
        <View style={styles.card}>
          <ThemedText variant="headline">Profil Belum Dibuat</ThemedText>
          <ThemedText variant="subhead">
            Lengkapi data tubuh Anda untuk menghitung kebutuhan kalori dan makro
            harian.
          </ThemedText>
          <Button
            title="Buat Profil Sekarang"
            onPress={() => router.push("/onboarding")}
          />
        </View>
        {apiKeyCard}
      </ScrollView>
    );
  }

  const activityLabel =
    ACTIVITY_OPTIONS.find((item) => item.value === profile.activityLevel)
      ?.label ?? profile.activityLevel;
  const goalLabel =
    GOAL_OPTIONS.find((item) => item.value === profile.goal)?.label ??
    profile.goal;

  const handleQuickWeightSave = async () => {
    const parsed = Number(weightInput);
    if (!Number.isFinite(parsed) || parsed < 30 || parsed > 250) {
      setWeightFeedback("Masukkan berat antara 30 hingga 250 kg.");
      return;
    }

    setSavingWeight(true);
    setWeightFeedback(null);
    try {
      await logWeight(parsed);
      setWeightFeedback(`Berat diperbarui menjadi ${parsed} kg.`);
    } catch (err) {
      setWeightFeedback(
        err instanceof Error ? err.message : "Gagal menyimpan berat badan."
      );
    } finally {
      setSavingWeight(false);
    }
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      <View style={styles.card}>
        <ThemedText variant="title">{profile.name}</ThemedText>
        <ThemedText variant="subhead">
          {profile.gender === "male" ? "Pria" : "Wanita"} · {profile.age} tahun ·{" "}
          {profile.heightCm} cm · {profile.weightKg} kg
        </ThemedText>
        <View style={[styles.goalBadge, { backgroundColor: brand.accentSoft }]}>
          <ThemedText
            variant="caption"
            style={{ color: brand.accentText, fontWeight: "600" }}
          >
            {goalLabel} (Target {profile.targetWeightKg} kg) · {activityLabel}
          </ThemedText>
        </View>
      </View>

      <View style={styles.card}>
        <ThemedText variant="headline">Rincian Kebutuhan Harian</ThemedText>
        <InfoRow label="BMR (Energi Basal)" value={`${profile.bmr} kkal`} />
        <InfoRow label="TDEE (Total Harian)" value={`${profile.tdee} kkal`} />
        <InfoRow
          label="Target Kalori Harian"
          value={`${profile.dailyCalories} kkal`}
          highlight={brand.accentText}
        />
        <InfoRow label="Target Protein" value={`${profile.targetProteinG} g`} />
        <InfoRow
          label="Target Karbohidrat"
          value={`${profile.targetCarbsG} g`}
        />
        <InfoRow label="Target Lemak" value={`${profile.targetFatG} g`} />
        <InfoRow
          label="Target Air Minum"
          value={`${profile.dailyWaterMl} ml`}
          last
        />
      </View>

      <View style={styles.card}>
        <ThemedText variant="headline">Perbarui Berat Badan</ThemedText>
        <View style={styles.weightFormRow}>
          <TextInput
            value={weightInput}
            onChangeText={setWeightInput}
            keyboardType="decimal-pad"
            placeholder="Misal: 64.5"
            placeholderTextColor={colors.secondaryLabel}
            style={[styles.input, styles.flexOne]}
          />
          <Button
            title="Catat"
            loading={savingWeight}
            onPress={() => void handleQuickWeightSave()}
          />
        </View>
        {weightFeedback ? (
          <ThemedText variant="caption" style={{ color: brand.accentText }}>
            {weightFeedback}
          </ThemedText>
        ) : null}
      </View>

      {apiKeyCard}

      <Button
        title="Ubah Profil & Hitung Ulang Target"
        variant="secondary"
        size="lg"
        onPress={() => router.push("/onboarding")}
      />
    </ScrollView>
  );
}

function InfoRow({
  label,
  value,
  highlight,
  last = false,
}: {
  label: string;
  value: string;
  highlight?: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, !last && styles.rowDivider]}>
      <ThemedText variant="body">{label}</ThemedText>
      <ThemedText
        variant="headline"
        style={highlight ? { color: highlight } : undefined}
      >
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.systemBackground,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  card: {
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.sm,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  statusBadge: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
  },
  goalBadge: {
    alignSelf: "flex-start",
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.full,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  weightFormRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
  },
  flexOne: {
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.separator,
    borderRadius: radius.sm,
    borderCurve: "continuous",
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm + 2,
    fontSize: 16,
    color: colors.label,
    backgroundColor: colors.systemBackground,
  },
});
