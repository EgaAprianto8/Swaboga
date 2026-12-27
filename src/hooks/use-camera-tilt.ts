import { Accelerometer } from "expo-sensors";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";

const UPDATE_INTERVAL_MS = 200;

/**
 * Follows how far the back camera points away from straight down, in radians.
 * Returns a function that reads the latest angle.
 */
export function useCameraTilt(active: boolean): () => number | undefined {
  const tiltRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    // Browsers ask for permission first, and the measurement works without it.
    if (!active || Platform.OS === "web") return;
    Accelerometer.setUpdateInterval(UPDATE_INTERVAL_MS);
    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      const total = Math.hypot(x, y, z);
      tiltRef.current =
        total > 0 ? Math.acos(Math.min(1, Math.abs(z) / total)) : undefined;
    });
    return () => {
      subscription.remove();
      tiltRef.current = undefined;
    };
  }, [active]);

  return () => tiltRef.current;
}
