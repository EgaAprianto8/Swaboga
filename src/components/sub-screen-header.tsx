import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { goBackOrHome } from "@/utils/navigation";

interface SubScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBackPress?: () => void;
  rightSlot?: React.ReactNode;
}

/**
 * Shared sub-page header with a reliable top-left back button across Web,
 * Android, and iOS so modal/stack routes never leave users stuck.
 */
export function SubScreenHeader({
  title,
  subtitle,
  onBackPress,
  rightSlot,
}: SubScreenHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        styles.bar,
        {
          paddingTop: Math.max(insets.top, spacing.sm) + spacing.xs,
          backgroundColor: palette.bg,
          borderBottomColor: palette.border,
        },
      ]}
    >
      <Pressable
        accessibilityLabel="Kembali"
        hitSlop={8}
        onPress={() => {
          triggerSelectionHaptic();
          if (onBackPress) {
            onBackPress();
          } else {
            goBackOrHome(router);
          }
        }}
        style={({ pressed }) => [
          styles.backBtn,
          {
            backgroundColor: palette.surfaceElevated,
            borderColor: palette.border,
          },
          pressed && styles.pressed,
        ]}
      >
        <PlatformIcon
          sf="chevron.left"
          material="arrow-back"
          size={19}
          color={palette.text}
        />
      </Pressable>

      <View style={styles.titleBlock}>
        <ThemedText variant="headline" numberOfLines={1}>
          {title}
        </ThemedText>
        {subtitle ? (
          <ThemedText variant="caption" numberOfLines={1}>
            {subtitle}
          </ThemedText>
        ) : null}
      </View>

      {rightSlot ? <View>{rightSlot}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  pressed: {
    opacity: 0.72,
  },
});
