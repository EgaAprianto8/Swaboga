import { Stack } from "expo-router";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";
import { Platform, StyleSheet, View } from "react-native";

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
                title: "Profil & Target Kalori",
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="edit-profile"
              options={{
                title: "Edit Profil Diri",
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="add-food"
              options={{
                title: "Catat Makanan",
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="barcode-scanner"
              options={{
                title: "Scan Barcode",
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="food-scanner"
              options={{
                title: "Pindai Makanan",
                headerShown: false,
                presentation: "modal",
              }}
            />
            <Stack.Screen
              name="food-journal"
              options={{
                title: "Jurnal Makan",
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="reminders"
              options={{
                title: "Pengingat Makan",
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
                title: "API Key Gemini",
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="settings-widget"
              options={{
                title: "Widget Layar Utama",
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="settings-reminders"
              options={{
                title: "Pengingat Makan",
                headerShown: false,
              }}
            />
          </Stack>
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
