import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KaloopLogo } from "@/components/kaloop-logo";
import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import { triggerSelectionHaptic } from "@/utils/haptics";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBrandMark?: boolean;
}

export function ScreenHeader({
  title,
  subtitle,
  showBrandMark = false,
}: ScreenHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark, toggleTheme } = useAppTheme();
  const { pendingReminderCount } = useSwaboga();

  return (
    <View
      style={[
        styles.header,
        {
          paddingTop: Math.max(insets.top, spacing.sm) + spacing.xs,
          backgroundColor: palette.bg,
          borderBottomColor: palette.border,
        },
      ]}
    >
      <View style={styles.leftRow}>
        {showBrandMark ? <KaloopLogo size={30} /> : null}

        <View style={styles.titleBlock}>
          <ThemedText variant="title">{title}</ThemedText>
          {subtitle ? (
            <ThemedText variant="caption" numberOfLines={1}>
              {subtitle}
            </ThemedText>
          ) : null}
        </View>
      </View>

      <View style={styles.rightActions}>
        <Pressable
          accessibilityLabel={
            isDark ? "Ubah ke Light Mode" : "Ubah ke Night Mode"
          }
          hitSlop={6}
          onPress={() => {
            triggerSelectionHaptic();
            toggleTheme();
          }}
          style={({ pressed }) => [
            styles.iconCircleBtn,
            {
              backgroundColor: palette.surfaceElevated,
              borderColor: palette.border,
            },
            pressed && styles.pressed,
          ]}
        >
          <PlatformIcon
            sf={isDark ? "sun.max.fill" : "moon.fill"}
            material={isDark ? "light-mode" : "dark-mode"}
            size={17}
            color={palette.text}
          />
        </Pressable>

        <Pressable
          accessibilityLabel={
            pendingReminderCount > 0
              ? `Pengaturan, ${pendingReminderCount} pengingat aktif`
              : "Pengaturan"
          }
          hitSlop={6}
          onPress={() => {
            triggerSelectionHaptic();
            router.push("/settings");
          }}
          style={({ pressed }) => [
            styles.iconCircleBtn,
            {
              backgroundColor: palette.surfaceElevated,
              borderColor: palette.border,
            },
            pressed && styles.pressed,
          ]}
        >
          <PlatformIcon
            sf="gearshape.fill"
            material="settings"
            size={17}
            color={palette.text}
          />
          {pendingReminderCount > 0 ? (
            <View
              style={[
                styles.notifDot,
                {
                  backgroundColor: palette.streak,
                  borderColor: palette.bg,
                },
              ]}
            />
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs + 2,
  },
  leftRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  rightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  iconCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  notifDot: {
    position: "absolute",
    top: -1,
    right: -1,
    width: 10,
    height: 10,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  pressed: {
    opacity: 0.72,
  },
});
