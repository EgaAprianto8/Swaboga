import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { IconButton } from "@/components/controls";
import { Icon } from "@/components/icon";
import { ThemedText } from "@/components/themed-text";
import { useAppUpdate } from "@/hooks/use-app-update";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius } from "@/theme";
import { triggerSelectionHaptic } from "@/utils/haptics";

/** Says on Beranda that a newer version can be downloaded. */
export function UpdateNotice() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { available, showNotice, dismissNotice } = useAppUpdate();
  if (!available || !showNotice) return null;

  return (
    <View style={[styles.notice, { backgroundColor: palette.panel }]}>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          triggerSelectionHaptic();
          router.push("/app-update");
        }}
        style={({ pressed }) => [styles.open, { opacity: pressed ? 0.65 : 1 }]}
      >
        <Icon name="download" size={22} color={palette.accentText} />
        <ThemedText style={styles.text}>
          Kaloop {available.version} tersedia
        </ThemedText>
      </Pressable>
      <IconButton
        icon="close"
        label="Tutup kabar versi baru"
        iconSize={18}
        color={palette.textMuted}
        onPress={() => void dismissNotice()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    minHeight: 52,
    paddingLeft: 16,
    paddingRight: 4,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    flexDirection: "row",
    alignItems: "center",
  },
  open: {
    flex: 1,
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  text: {
    flex: 1,
    fontWeight: "700",
  },
});
