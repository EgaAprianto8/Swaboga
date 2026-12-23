import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "@/components/controls";
import { ThemedText } from "@/components/themed-text";
import { goBackOrHome } from "@/utils/navigation";

/** Title bar with a back button for every screen outside the tabs. */
export function SubScreenHeader({
  title,
  onBackPress,
  rightSlot,
}: {
  title: string;
  onBackPress?: () => void;
  rightSlot?: ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingTop: insets.top + 10 }]}>
      <IconButton
        icon="back"
        label="Kembali"
        iconSize={24}
        onPress={onBackPress ?? (() => goBackOrHome(router))}
      />
      <ThemedText
        variant="title"
        accessibilityRole="header"
        numberOfLines={1}
        style={styles.title}
      >
        {title}
      </ThemedText>
      {rightSlot}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingLeft: 10,
    paddingRight: 20,
    paddingBottom: 6,
  },
  title: {
    flex: 1,
    fontSize: 21,
  },
});
