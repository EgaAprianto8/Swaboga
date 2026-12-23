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
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TextLink } from "@/components/controls";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { ON_HEAD } from "@/theme";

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
// Undo needs time to read the message first.
const ACTION_DISMISS_MS = 6000;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const [toast, setToast] = useState<ToastState | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idCounter = useRef(0);
  const enterAnim = useRef(new Animated.Value(0)).current;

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

      timerRef.current = setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, options?.onAction ? ACTION_DISMISS_MS : AUTO_DISMISS_MS);
    },
    [clearTimer, enterAnim, reduceMotion]
  );

  useEffect(() => clearTimer, [clearTimer]);

  const translateY = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });

  return (
    <ToastContext value={{ showToast }}>
      <View style={styles.root}>
        {children}
        {toast ? (
          <View
            pointerEvents="box-none"
            style={[styles.overlay, { bottom: insets.bottom + 96 }]}
          >
            <Animated.View
              key={toast.id}
              accessibilityLiveRegion="polite"
              style={[
                styles.toastCard,
                {
                  backgroundColor: palette.toast,
                  opacity: enterAnim,
                  transform: [{ translateY }],
                },
              ]}
            >
              <Pressable onPress={dismiss} style={styles.message}>
                <ThemedText
                  variant="subhead"
                  numberOfLines={3}
                  style={{
                    color: toast.variant === "error" ? "#FFB4A3" : "#FFFFFF",
                  }}
                >
                  {toast.message}
                </ThemedText>
              </Pressable>

              {toast.actionLabel && toast.onAction ? (
                <TextLink
                  title={toast.actionLabel}
                  color={ON_HEAD.highlight}
                  onPress={() => {
                    const action = toast.onAction;
                    dismiss();
                    action?.();
                  }}
                />
              ) : null}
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
  },
  overlay: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 1000,
  },
  toastCard: {
    minHeight: 56,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderCurve: "continuous",
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  message: {
    flex: 1,
    minHeight: 56,
    paddingVertical: 10,
    justifyContent: "center",
  },
});
