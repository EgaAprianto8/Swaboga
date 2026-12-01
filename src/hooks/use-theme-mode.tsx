import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { getSwabogaRepository } from "@/db/repository";
import { PALETTES, type SwabogaPalette, type ThemeMode } from "@/theme";

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  palette: SwabogaPalette;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeModeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  // Night mode is the default character of Swaboga.
  const [mode, setMode] = useState<ThemeMode>("dark");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const repo = await getSwabogaRepository();
        const saved = await repo.getSetting("theme_mode");
        if (active && (saved === "dark" || saved === "light")) {
          setMode(saved);
        }
      } catch {
        // Keep default dark mode if storage isn't ready yet.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setThemeMode = useCallback((next: ThemeMode) => {
    setMode(next);
    void (async () => {
      try {
        const repo = await getSwabogaRepository();
        await repo.setSetting("theme_mode", next);
      } catch {
        // Ignore persistence errors to keep UI responsive.
      }
    })();
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeMode(mode === "dark" ? "light" : "dark");
  }, [mode, setThemeMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark: mode === "dark",
      palette: PALETTES[mode],
      setThemeMode,
      toggleTheme,
    }),
    [mode, setThemeMode, toggleTheme]
  );

  return <ThemeModeContext value={value}>{children}</ThemeModeContext>;
}

export function useAppTheme(): ThemeContextValue {
  const ctx = use(ThemeModeContext);
  if (!ctx) {
    throw new Error("useAppTheme harus dipanggil di dalam AppThemeProvider.");
  }
  return ctx;
}
