import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_600SemiBold } from "@expo-google-fonts/plus-jakarta-sans/600SemiBold";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { PlusJakartaSans_800ExtraBold } from "@expo-google-fonts/plus-jakarta-sans/800ExtraBold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";
import { Platform, StyleSheet, View } from "react-native";

import { AppUpdateProvider } from "@/hooks/use-app-update";
import { CloudBackupProvider } from "@/hooks/use-cloud-backup";
import { SwabogaProvider } from "@/hooks/use-swaboga-store";
import { AppThemeProvider, useAppTheme } from "@/hooks/use-theme-mode";
import { ToastProvider } from "@/hooks/use-toast";

// Keeps Beranda under screens opened from a deep link, so Back returns there.
export const unstable_settings = {
  anchor: "(tabs)",
};

function RootNavigator() {
  const { isDark, palette } = useAppTheme();

  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          primary: palette.accent,
          background: palette.bg,
          card: palette.surface,
          text: palette.text,
          border: palette.border,
          notification: palette.accent,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          primary: palette.accent,
          background: palette.bg,
          card: palette.surface,
          text: palette.text,
          border: palette.border,
          notification: palette.accent,
        },
      };

  const stack = (
    <ThemeProvider value={navTheme}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <ToastProvider>
        <SwabogaProvider>
          <AppUpdateProvider>
            <CloudBackupProvider>
              <Stack
                screenOptions={{
                  headerStyle: { backgroundColor: palette.surface },
                  headerTintColor: palette.text,
                  headerShadowVisible: false,
                  contentStyle: { backgroundColor: palette.bg },
                }}
              >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen
                  name="onboarding"
                  options={{
                    title: "Profil dan target",
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="edit-profile"
                  options={{
                    title: "Ubah profil",
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="target-review"
                  options={{
                    title: "Evaluasi target",
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="add-food"
                  options={{
                    title: "Catat makanan",
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="barcode-scanner"
                  options={{
                    title: "Scan barcode",
                    headerShown: false,
                    presentation: "modal",
                  }}
                />
                <Stack.Screen
                  name="food-scanner"
                  options={{
                    title: "Pindai makanan",
                    headerShown: false,
                    presentation: "modal",
                  }}
                />
                <Stack.Screen
                  name="food-journal"
                  options={{
                    title: "Jurnal makan",
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="reminders"
                  options={{
                    title: "Pengingat makan",
                    headerShown: false,
                    presentation: "modal",
                  }}
                />
                <Stack.Screen
                  name="settings"
                  options={{
                    title: "Pengaturan",
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="settings-api-key"
                  options={{
                    title: "API key",
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="account"
                  options={{
                    title: "Akun dan cadangan",
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="app-update"
                  options={{
                    title: "Versi Kaloop",
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="settings-widget"
                  options={{
                    title: "Widget layar utama",
                    headerShown: false,
                  }}
                />
                <Stack.Screen
                  name="settings-reminders"
                  options={{
                    title: "Pengingat makan",
                    headerShown: false,
                  }}
                />
              </Stack>
            </CloudBackupProvider>
          </AppUpdateProvider>
        </SwabogaProvider>
      </ToastProvider>
    </ThemeProvider>
  );

  if (Platform.OS === "web") {
    return (
      <View
        style={[styles.webBackdrop, { backgroundColor: palette.backdrop }]}
      >
        <View
          style={[
            styles.mobileViewport,
            {
              backgroundColor: palette.bg,
              borderColor: palette.border,
            },
          ]}
        >
          {stack}
        </View>
      </View>
    );
  }

  return stack;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  // The system font takes over when the app font cannot be loaded.
  if (!fontsLoaded && !fontError) return null;

  return (
    <AppThemeProvider>
      <RootNavigator />
    </AppThemeProvider>
  );
}

const styles = StyleSheet.create({
  webBackdrop: {
    flex: 1,
    alignItems: "center",
  },
  mobileViewport: {
    flex: 1,
    width: "100%",
    maxWidth: 480,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
});
