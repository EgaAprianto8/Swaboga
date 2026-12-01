import type { SFSymbol } from "expo-symbols";
import type MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { ComponentProps } from "react";

import type { ThemeMode } from "@/theme/colors";
import type { MealType } from "@/types/nutrition";

type MaterialName = ComponentProps<typeof MaterialIcons>["name"];

export interface MealVisualSpec {
  value: MealType;
  label: string;
  timeHint: string;
  accent: string;
  softBg: string;
  sf: SFSymbol;
  material: MaterialName;
}

const MEAL_VISUALS: Record<
  MealType,
  {
    label: string;
    timeHint: string;
    sf: SFSymbol;
    material: MaterialName;
    darkAccent: string;
    lightAccent: string;
    softBg: string;
  }
> = {
  breakfast: {
    label: "Sarapan",
    timeHint: "05–10",
    sf: "sunrise.fill",
    material: "wb-twilight",
    darkAccent: "#FBBF24",
    lightAccent: "#B45309",
    softBg: "rgba(245, 158, 11, 0.15)",
  },
  lunch: {
    label: "Makan Siang",
    timeHint: "10–15",
    sf: "sun.max.fill",
    material: "wb-sunny",
    darkAccent: "#FB923C",
    lightAccent: "#C2410C",
    softBg: "rgba(251, 146, 60, 0.15)",
  },
  dinner: {
    label: "Makan Malam",
    timeHint: "18–24",
    sf: "moon.stars.fill",
    material: "nights-stay",
    darkAccent: "#818CF8",
    lightAccent: "#4338CA",
    softBg: "rgba(99, 102, 241, 0.16)",
  },
  snack: {
    label: "Camilan",
    timeHint: "15–18",
    sf: "cup.and.saucer.fill",
    material: "local-cafe",
    darkAccent: "#C084FC",
    lightAccent: "#7E22CE",
    softBg: "rgba(168, 85, 247, 0.15)",
  },
};

export function getMealVisual(
  mealType: MealType,
  mode: ThemeMode = "dark"
): MealVisualSpec {
  const item = MEAL_VISUALS[mealType];
  return {
    value: mealType,
    label: item.label,
    timeHint: item.timeHint,
    accent: mode === "dark" ? item.darkAccent : item.lightAccent,
    softBg: item.softBg,
    sf: item.sf,
    material: item.material,
  };
}
