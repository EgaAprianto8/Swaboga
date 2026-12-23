import { useIsFocused } from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";

/** Light status bar icons while a screen with a green header is in front. */
export function HeadStatusBar() {
  return useIsFocused() ? <StatusBar style="light" /> : null;
}
