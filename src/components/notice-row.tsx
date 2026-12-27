import { Pressable, StyleSheet, View } from "react-native";

import { IconButton } from "@/components/controls";
import { Icon, type IconName } from "@/components/icon";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius } from "@/theme";
import { triggerSelectionHaptic } from "@/utils/haptics";

/** One line of news on Beranda that opens a screen and can be closed. */
export function NoticeRow({
  icon,
  text,
  closeLabel,
  onPress,
  onClose,
}: {
  icon: IconName;
  text: string;
  closeLabel: string;
  onPress: () => void;
  onClose: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.notice, { backgroundColor: palette.panel }]}>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          triggerSelectionHaptic();
          onPress();
        }}
        style={({ pressed }) => [styles.open, { opacity: pressed ? 0.65 : 1 }]}
      >
        <Icon name={icon} size={22} color={palette.accentText} />
        <ThemedText style={styles.text}>{text}</ThemedText>
      </Pressable>
      <IconButton
        icon="close"
        label={closeLabel}
        iconSize={18}
        color={palette.textMuted}
        onPress={onClose}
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
