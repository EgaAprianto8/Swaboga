import * as SecureStore from "expo-secure-store";
import { Linking, Platform } from "react-native";

export type ApiKeyService = "gemini" | "roboflow";

const KEY_STORAGE: Record<ApiKeyService, string> = {
  gemini: "swaboga_gemini_api_key",
  roboflow: "kaloop_roboflow_api_key",
};

/** Where each service hands out its free key. */
export const API_KEY_URLS: Record<ApiKeyService, string> = {
  gemini: "https://aistudio.google.com/apikey",
  roboflow: "https://app.roboflow.com/settings/api",
};

/** Opens the page with the service's API keys in the system browser. */
export async function openApiKeyPage(service: ApiKeyService): Promise<boolean> {
  try {
    await Linking.openURL(API_KEY_URLS[service]);
    return true;
  } catch {
    return false;
  }
}

export async function getStoredApiKey(
  service: ApiKeyService
): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      const value = globalThis.localStorage?.getItem(KEY_STORAGE[service]);
      return value && value.trim() ? value.trim() : null;
    } catch {
      return null;
    }
  }

  const value = await SecureStore.getItemAsync(KEY_STORAGE[service]);
  return value && value.trim() ? value.trim() : null;
}

export async function saveStoredApiKey(
  service: ApiKeyService,
  apiKey: string
): Promise<void> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    await deleteStoredApiKey(service);
    return;
  }

  if (Platform.OS === "web") {
    globalThis.localStorage?.setItem(KEY_STORAGE[service], cleaned);
    return;
  }

  await SecureStore.setItemAsync(KEY_STORAGE[service], cleaned);
}

export async function deleteStoredApiKey(
  service: ApiKeyService
): Promise<void> {
  if (Platform.OS === "web") {
    globalThis.localStorage?.removeItem(KEY_STORAGE[service]);
    return;
  }

  await SecureStore.deleteItemAsync(KEY_STORAGE[service]);
}

export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (trimmed.length <= 8) {
    return "••••••••";
  }
  return `${trimmed.slice(0, 4)}••••••${trimmed.slice(-4)}`;
}
