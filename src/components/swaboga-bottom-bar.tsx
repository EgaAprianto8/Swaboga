import { type ComponentProps } from "react";
import { Redirect, Tabs, useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius } from "@/theme";
import { triggerSelectionHaptic } from "@/utils/haptics";

type TabsBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const TAB_ICON_MAP = {
  "(home)": "home",
  "(log)": "fork",
  "(history)": "chart",
  "(profile)": "user",
} as const satisfies Record<string, IconName>;

type KnownTabName = keyof typeof TAB_ICON_MAP;

function isKnownTabName(name: string): name is KnownTabName {
  return name in TAB_ICON_MAP;
}

/**
 * 5-slot bottom navigation bar pairing the 4 primary tabs with a raised
 * circular center camera button linking to the unified Foto AI & Barcode screen.
 */
export function SwabogaBottomBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: TabsBarProps) {
  const router = useRouter();
  const { palette } = useAppTheme();

  const leftRoutes = state.routes.slice(0, 2);
  const rightRoutes = state.routes.slice(2);

  const renderTabButton = (
    route: (typeof state.routes)[number],
    index: number
  ) => {
    const isFocused = state.index === index;
    const descriptor = descriptors[route.key];
    const label = descriptor?.options?.title ?? route.name;
    const iconName = isKnownTabName(route.name)
      ? TAB_ICON_MAP[route.name]
      : TAB_ICON_MAP["(home)"];
    const color = isFocused ? palette.accentText : palette.textMuted;

    const handlePress = () => {
      const event = emitter.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });

      if (!isFocused && !event.defaultPrevented) {
        triggerSelectionHaptic();
        navigateToTab(route.key);
      }
    };

    const handleLongPress = () => {
      emitter.emit({
        type: "tabLongPress",
        target: route.key,
      });
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityState={isFocused ? { selected: true } : {}}
        accessibilityLabel={label}
        onPress={handlePress}
        onLongPress={handleLongPress}
        style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
      >
        <Icon
          name={iconName}
          size={23}
          color={color}
          strokeWidth={isFocused ? 2.4 : 1.9}
        />
        <ThemedText
          variant="caption"
          numberOfLines={1}
          style={[
            styles.tabLabel,
            { color, fontWeight: isFocused ? "700" : "500" },
          ]}
        >
          {label}
        </ThemedText>
      </Pressable>
    );
  };

  const bottomPad = Math.max(insets.bottom, 10);

  return (
    <View
      style={[
        styles.barOuter,
        {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          paddingBottom: bottomPad,
        },
      ]}
    >
      <View style={styles.barRow}>
        {leftRoutes.map((route, idx) => renderTabButton(route, idx))}

        {/* Centered Circular Camera / Barcode Scanner Button */}
        <View style={styles.centerSlot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Foto dan Barcode Makanan"
            onPress={() => {
              triggerSelectionHaptic();
              router.push("/food-scanner");
            }}
            style={({ pressed }) => [
              styles.centerCircleWrap,
              pressed && styles.centerPressed,
            ]}
          >
            <View
              style={[
                styles.centerCircle,
                {
                  backgroundColor: palette.accent,
                  borderColor: palette.surface,
                },
              ]}
            >
              <Icon name="camera" size={27} color={palette.onTint} />
            </View>
          </Pressable>
        </View>

        {rightRoutes.map((route, idx) =>
          renderTabButton(route, leftRoutes.length + idx)
        )}
      </View>
    </View>
  );
}

/**
 * Shared tab navigator layout used identically on iOS, Android, and Web.
 */
export function SwabogaTabsNavigator() {
  const { palette } = useAppTheme();
  const { status, profile } = useSwaboga();

  if (status === "loading") {
    return (
      <View style={[styles.loader, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={palette.accent} />
      </View>
    );
  }

  if (status === "ready" && !profile) {
    return <Redirect href="/onboarding" />;
  }

  return (
    <Tabs
      tabBar={(props) => <SwabogaBottomBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="(home)" options={{ title: "Beranda" }} />
      <Tabs.Screen name="(log)" options={{ title: "Catat" }} />
      <Tabs.Screen name="(history)" options={{ title: "Riwayat" }} />
      <Tabs.Screen name="(profile)" options={{ title: "Profil" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  barOuter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    overflow: "visible",
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    overflow: "visible",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
    gap: 3,
  },
  tabLabel: {
    fontSize: 12,
    lineHeight: 16,
  },
  centerSlot: {
    width: 76,
    alignItems: "center",
    justifyContent: "flex-end",
    overflow: "visible",
  },
  centerCircleWrap: {
    marginTop: -40,
  },
  centerCircle: {
    width: 70,
    height: 70,
    borderRadius: radius.full,
    borderWidth: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.72,
  },
  centerPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
