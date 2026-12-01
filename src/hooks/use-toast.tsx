import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";

export type ToastVariant = "success" | "info" | "error";

export interface ToastActionOptions {
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastState {
  id: number;
  message: string;
  variant: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextValue {
  showToast: (
    message: string,
    variant?: ToastVariant,
    options?: ToastActionOptions
  ) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);
const AUTO_DISMISS_MS = 3000;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const [toast, setToast] = useState<ToastState | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idCounter = useRef(0);
  const enterAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled);
      })
      .catch(() => {
        // Fallback smoothly when AccessibilityInfo query is unavailable.
      });
    return () => {
      active = false;
    };
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismiss = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const showToast = useCallback(
    (
      message: string,
      variant: ToastVariant = "success",
      options?: ToastActionOptions
    ) => {
      clearTimer();
      idCounter.current += 1;
      setToast({
        id: idCounter.current,
        message,
        variant,
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
      });

      enterAnim.stopAnimation();
      progressAnim.stopAnimation();

      if (reduceMotion) {
        enterAnim.setValue(1);
      } else {
        enterAnim.setValue(0);
        Animated.timing(enterAnim, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }).start();
      }

      progressAnim.setValue(1);
      Animated.timing(progressAnim, {
        toValue: 0,
        duration: AUTO_DISMISS_MS,
        easing: Easing.linear,
        useNativeDriver: false,
      }).start();

      timerRef.current = setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, AUTO_DISMISS_MS);
    },
    [clearTimer, enterAnim, progressAnim, reduceMotion]
  );

  useEffect(() => clearTimer, [clearTimer]);

  const accentColor =
    toast?.variant === "error"
      ? palette.danger
      : toast?.variant === "info"
        ? palette.water
        : palette.accent;

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  const translateY = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-10, 0],
  });

  const topOffset =
    Platform.OS === "web"
      ? spacing.md + 58
      : Math.max(insets.top, spacing.sm) + 58;

  return (
    <ToastContext value={{ showToast }}>
      <View style={styles.root}>
        {children}
        {toast ? (
          <View
            pointerEvents="box-none"
            style={[styles.overlay, { top: topOffset }]}
          >
            <Animated.View
              key={toast.id}
              style={[
                styles.toastCard,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                  opacity: enterAnim,
                  transform: [{ translateY }],
                },
              ]}
            >
              <Pressable onPress={dismiss} style={styles.toastMainPress}>
                <View
                  style={[
                    styles.iconPill,
                    { backgroundColor: palette.surface },
                  ]}
                >
                  <PlatformIcon
                    sf={
                      toast.variant === "error"
                        ? "exclamationmark.circle.fill"
                        : "checkmark.circle.fill"
                    }
                    material={
                      toast.variant === "error" ? "error" : "check-circle"
                    }
                    size={16}
                    color={accentColor}
                  />
                </View>

                <ThemedText
                  variant="subhead"
                  style={{ flex: 1, fontWeight: "600", color: palette.text }}
                  numberOfLines={2}
                >
                  {toast.message}
                </ThemedText>

                {toast.actionLabel && toast.onAction ? (
                  <Pressable
                    onPress={() => {
                      const action = toast.onAction;
                      dismiss();
                      action?.();
                    }}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      {
                        backgroundColor: palette.accentSoft,
                        borderColor: palette.accent,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <ThemedText
                      variant="caption"
                      style={{ color: palette.accentText, fontWeight: "700" }}
                    >
                      {toast.actionLabel}
                    </ThemedText>
                  </Pressable>
                ) : null}
              </Pressable>

              <View
                style={[styles.progressTrack, { backgroundColor: palette.track }]}
              >
                <Animated.View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: accentColor,
                      width: progressWidth,
                    },
                  ]}
                />
              </View>
            </Animated.View>
          </View>
        ) : null}
      </View>
    </ToastContext>
  );
}

export function useToast(): ToastContextValue {
  const ctx = use(ToastContext);
  if (!ctx) {
    throw new Error("useToast harus dipakai di dalam ToastProvider.");
  }
  return ctx;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: "relative",
  },
  overlay: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
    zIndex: 999,
    alignItems: "center",
  },
  toastCard: {
    width: "100%",
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 6,
  },
  toastMainPress: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm + 2,
  },
  iconPill: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtn: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  pressed: {
    opacity: 0.72,
  },
  progressTrack: {
    height: 2,
    width: "100%",
  },
  progressFill: {
    height: "100%",
  },
});
