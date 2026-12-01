import { ScrollView, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { colors, radius, spacing, useBrandColors } from "@/theme";

const ROADMAP_ITEMS = [
  {
    title: "Target Kalori Harian",
    detail: "Kalkulator BMR, TDEE, dan target makronutrien sesuai tujuan.",
  },
  {
    title: "Pemindai Foto Makanan",
    detail: "Analisis komponen hidangan, estimasi gramasi, kalori, dan protein.",
  },
  {
    title: "Catatan Lokal & TKPI",
    detail: "Penyimpanan SQLite offline serta referensi pangan Indonesia.",
  },
] as const;

export function HomeScreen() {
  const brand = useBrandColors();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      <View
        style={[
          styles.banner,
          { backgroundColor: brand.accentSoft },
        ]}
      >
        <ThemedText variant="caption" style={{ color: brand.accentText, fontWeight: "600" }}>
          SWABOGA · TAHAP INISIALISASI
        </ThemedText>
        <ThemedText variant="title" style={{ color: brand.accentText }}>
          Sadar Menakar Asupan Harian
        </ThemedText>
        <ThemedText variant="subhead" style={{ color: brand.accentText }}>
          Fondasi proyek Expo TypeScript siap dikembangkan. Mulai dari kalkulator kebutuhan kalori hingga pemindai makanan.
        </ThemedText>
      </View>

      <View style={styles.section}>
        <ThemedText variant="headline">Rencana Modul Inti</ThemedText>
        <View style={styles.listGroup}>
          {ROADMAP_ITEMS.map((item, index) => (
            <View
              key={item.title}
              style={[
                styles.listRow,
                index < ROADMAP_ITEMS.length - 1 && styles.listRowDivider,
              ]}
            >
              <ThemedText variant="headline">{item.title}</ThemedText>
              <ThemedText variant="subhead">{item.detail}</ThemedText>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.systemBackground,
  },
  container: {
    padding: spacing.md,
    gap: spacing.lg,
  },
  banner: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    gap: spacing.sm,
  },
  section: {
    gap: spacing.sm,
  },
  listGroup: {
    backgroundColor: colors.secondarySystemBackground,
    borderRadius: radius.md,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  listRow: {
    padding: spacing.md,
    gap: spacing.xs,
  },
  listRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
});
