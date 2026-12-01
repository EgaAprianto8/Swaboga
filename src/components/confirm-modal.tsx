import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  iconSf?: React.ComponentProps<typeof PlatformIcon>["sf"];
  iconMaterial?: React.ComponentProps<typeof PlatformIcon>["material"];
  previewContent?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Modern cross-platform confirmation dialog (works identically on Web, Android, and iOS)
 * matched cleanly to Kaloop's light/night theme tokens.
 */
export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = "Konfirmasi",
  cancelLabel = "Batal",
  tone = "default",
  iconSf = "exclamationmark.triangle.fill",
  iconMaterial = "help-outline",
  previewContent,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const { isDark, palette } = useAppTheme();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    if (!visible) return;
    fadeAnim.setValue(0);
    scaleAnim.setValue(0.94);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 170,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 110,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();
  }, [fadeAnim, scaleAnim, visible]);

  const isDanger = tone === "danger";
  const confirmBg = isDanger ? "#DC2626" : palette.accent;
  const confirmTextColor = isDanger ? "#FFFFFF" : palette.onTint;
  const iconBg = isDanger ? palette.dangerSoft : palette.accentSoft;
  const iconBorder = isDanger
    ? isDark
      ? "rgba(248, 113, 113, 0.28)"
      : "rgba(220, 38, 38, 0.22)"
    : palette.accent;
  const iconColor = isDanger ? palette.danger : palette.accentText;

  const webBackdropBlur =
    Platform.OS === "web"
      ? ({
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
        } as unknown as Record<string, string>)
      : undefined;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.overlayRoot}>
        <Pressable
          accessibilityLabel="Tutup dialog"
          onPress={onCancel}
          style={[
            StyleSheet.absoluteFill,
            styles.backdrop,
            {
              backgroundColor: isDark
                ? "rgba(5, 7, 10, 0.72)"
                : "rgba(17, 24, 39, 0.45)",
            },
            webBackdropBlur,
          ]}
        />

        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <View
            style={[
              styles.iconHalo,
              {
                backgroundColor: iconBg,
                borderColor: iconBorder,
              },
            ]}
          >
            <PlatformIcon
              sf={iconSf}
              material={iconMaterial}
              size={24}
              color={iconColor}
            />
          </View>

          <View style={styles.headerBlock}>
            <ThemedText variant="headline" style={styles.centerText}>
              {title}
            </ThemedText>
            {message ? (
              <ThemedText
                variant="subhead"
                style={[styles.centerText, { color: palette.textMuted }]}
              >
                {message}
              </ThemedText>
            ) : null}
          </View>

          {previewContent ? (
            <View
              style={[
                styles.previewBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              {previewContent}
            </View>
          ) : null}

          <View style={styles.actionsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              onPress={onCancel}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                  borderWidth: 1,
                },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText
                variant="subhead"
                style={{ fontWeight: "600", color: palette.text }}
              >
                {cancelLabel}
              </ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: confirmBg,
                },
                pressed && styles.pressed,
              ]}
            >
              {isDanger ? (
                <PlatformIcon
                  sf="trash.fill"
                  material="delete-outline"
                  size={16}
                  color={confirmTextColor}
                />
              ) : null}
              <ThemedText
                variant="subhead"
                style={{ fontWeight: "700", color: confirmTextColor }}
              >
                {confirmLabel}
              </ThemedText>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  backdrop: {
    zIndex: 0,
  },
  card: {
    zIndex: 1,
    width: "100%",
    maxWidth: 356,
    borderRadius: radius.lg + 4,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
    alignItems: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.28,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  iconHalo: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerBlock: {
    gap: spacing.xs,
    width: "100%",
    alignItems: "center",
  },
  centerText: {
    textAlign: "center",
  },
  previewBox: {
    width: "100%",
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.sm + 4,
  },
  actionsRow: {
    flexDirection: "row",
    width: "100%",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  actionBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    borderCurve: "continuous",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
  },
  pressed: {
    opacity: 0.78,
  },
});
