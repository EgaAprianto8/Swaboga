import { Stack } from "expo-router";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "expo-router/react-navigation";
import { useColorScheme } from "react-native";

import { SwabogaProvider } from "@/hooks/use-swaboga-store";

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <SwabogaProvider>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="onboarding"
            options={{
              title: "Profil & Target Kalori",
              presentation: "modal",
            }}
          />
          <Stack.Screen
            name="add-food"
            options={{
              title: "Catat Makanan",
              presentation: "formSheet",
              sheetGrabberVisible: true,
              sheetAllowedDetents: [0.85, 1.0],
            }}
          />
          <Stack.Screen
            name="barcode-scanner"
            options={{
              title: "Scan Barcode",
              headerShown: false,
              presentation: "fullScreenModal",
            }}
          />
          <Stack.Screen
            name="food-scanner"
            options={{
              title: "Pindai Foto Makanan",
              presentation: "modal",
            }}
          />
        </Stack>
      </SwabogaProvider>
    </ThemeProvider>
  );
}
