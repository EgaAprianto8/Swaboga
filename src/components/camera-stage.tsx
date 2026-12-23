import type { PermissionResponse } from "expo-camera";
import * as Linking from "expo-linking";
import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { IconButton } from "@/components/controls";
import { HeadStatusBar } from "@/components/head-status-bar";
import { Icon, type IconName } from "@/components/icon";
import { ThemedText } from "@/components/themed-text";
import { CAMERA, radius } from "@/theme";
import { triggerSelectionHaptic } from "@/utils/haptics";

export type FoodScanMode = "photo" | "barcode";

const MODES: readonly { value: FoodScanMode; label: string }[] = [
  { value: "photo", label: "Foto" },
  { value: "barcode", label: "Barcode" },
];

/** Full-screen camera with the mode switch on top and the actions in a panel below. */
export function CameraStage({
  camera,
  mode,
  onChangeMode,
  onClose,
  torch,
  onToggleTorch,
  overlay,
  children,
}: {
  /** The live picture, or nothing while the camera may not be used. */
  camera: ReactNode;
  mode: FoodScanMode;
  onChangeMode: (next: FoodScanMode) => void;
  onClose: () => void;
  torch: boolean;
  onToggleTorch: () => void;
  overlay?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <HeadStatusBar />
      <View style={StyleSheet.absoluteFill}>{camera}</View>
      <View style={[styles.topRow, { paddingTop: insets.top + 12 }]}>
        <IconButton
          icon="close"
          label="Tutup kamera"
          size={48}
          color={CAMERA.text}
          background={CAMERA.bg}
          onPress={onClose}
        />
        <View style={styles.modes}>
          {MODES.map((item) => {
            const active = mode === item.value;
            return (
              <Pressable
                key={item.value}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  triggerSelectionHaptic();
                  onChangeMode(item.value);
                }}
                style={[
                  styles.mode,
                  active && { backgroundColor: CAMERA.text },
                ]}
              >
                <ThemedText
                  style={{
                    fontWeight: "700",
                    color: active ? CAMERA.bg : CAMERA.text,
                  }}
                >
                  {item.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
        <IconButton
          icon="flash"
          label={torch ? "Matikan lampu" : "Nyalakan lampu"}
          size={48}
          color={torch ? CAMERA.onHighlight : CAMERA.text}
          background={torch ? CAMERA.highlight : CAMERA.bg}
          onPress={onToggleTorch}
        />
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === "web" ? undefined : "padding"}
        style={styles.main}
      >
        <View pointerEvents="box-none" style={styles.overlay}>
          {overlay}
        </View>
        <View
          style={[
            styles.panel,
            { paddingBottom: Math.max(insets.bottom, 12) + 12 },
          ]}
        >
          {children}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Asks for the camera, or opens the settings once Android stops asking. */
export function CameraPermissionNote({
  permission,
  onRequest,
}: {
  permission: PermissionResponse | null;
  onRequest: () => void;
}) {
  if (!permission || permission.granted) return null;
  return (
    <View style={styles.note}>
      <ThemedText variant="headline" style={styles.noteText}>
        Izinkan kamera untuk memindai
      </ThemedText>
      <ThemedText variant="subhead" style={styles.noteText}>
        Tanpa izin, foto dari galeri tetap bisa dipakai.
      </ThemedText>
      <Button
        title={permission.canAskAgain ? "Izinkan kamera" : "Buka pengaturan HP"}
        variant="highlight"
        size="sm"
        onPress={() => {
          if (permission.canAskAgain) {
            onRequest();
          } else {
            void Linking.openSettings();
          }
        }}
      />
    </View>
  );
}

/** Icon over a label, on the dark camera panel. */
export function CameraAction({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        triggerSelectionHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.action,
        { opacity: disabled ? 0.45 : pressed ? 0.6 : 1 },
      ]}
    >
      <Icon name={icon} size={24} color={CAMERA.text} />
      <ThemedText variant="caption" style={styles.actionLabel}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#22382D",
  },
  topRow: {
    zIndex: 1,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modes: {
    padding: 2,
    borderRadius: radius.full,
    backgroundColor: CAMERA.bg,
    flexDirection: "row",
  },
  mode: {
    minWidth: 100,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  main: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  panel: {
    paddingTop: 16,
    paddingHorizontal: 20,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderCurve: "continuous",
    backgroundColor: CAMERA.bg,
    gap: 18,
  },
  note: {
    alignItems: "center",
    gap: 10,
  },
  noteText: {
    color: CAMERA.text,
    textAlign: "center",
  },
  action: {
    width: 92,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  actionLabel: {
    color: CAMERA.text,
    fontWeight: "600",
  },
});
