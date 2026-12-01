import { Stack } from "expo-router";

export const unstable_settings = {
  anchor: "log-meal",
};

export default function LogMealStackLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
