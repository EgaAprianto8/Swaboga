import * as SecureStore from "expo-secure-store";
import { Linking, Platform } from "react-native";

const GEMINI_KEY_STORAGE = "swaboga_gemini_api_key";

export const GEMINI_AI_STUDIO_KEY_URL = "https://aistudio.google.com/apikey";

/** Opens Google AI Studio API Key creation page in the system browser. */
export async function openGeminiApiKeyPage(): Promise<boolean> {
  try {
    await Linking.openURL(GEMINI_AI_STUDIO_KEY_URL);
    return true;
  } catch {
    return false;
  }
}

export async function getStoredGeminiApiKey(): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      const value = globalThis.localStorage?.getItem(GEMINI_KEY_STORAGE);
      return value && value.trim() ? value.trim() : null;
    } catch {
      return null;
    }
  }

  const value = await SecureStore.getItemAsync(GEMINI_KEY_STORAGE);
  return value && value.trim() ? value.trim() : null;
}

export async function saveStoredGeminiApiKey(apiKey: string): Promise<void> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    await deleteStoredGeminiApiKey();
    return;
  }

  if (Platform.OS === "web") {
    globalThis.localStorage?.setItem(GEMINI_KEY_STORAGE, cleaned);
    return;
  }

  await SecureStore.setItemAsync(GEMINI_KEY_STORAGE, cleaned);
}

export async function deleteStoredGeminiApiKey(): Promise<void> {
  if (Platform.OS === "web") {
    globalThis.localStorage?.removeItem(GEMINI_KEY_STORAGE);
    return;
  }

  await SecureStore.deleteItemAsync(GEMINI_KEY_STORAGE);
}

export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (trimmed.length <= 8) {
    return "••••••••";
  }
  return `${trimmed.slice(0, 4)}••••••${trimmed.slice(-4)}`;
}
