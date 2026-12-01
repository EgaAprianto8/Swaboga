import { Stack } from "expo-router";

export const unstable_settings = {
  anchor: "calendar",
};

export default function HistoryStackLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
