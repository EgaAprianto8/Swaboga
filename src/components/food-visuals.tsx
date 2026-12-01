import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";

import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import { inferFoodVisualKind, type FoodVisualKind } from "@/utils/food-icon";

type MaterialName = ComponentProps<typeof MaterialIcons>["name"];

const KIND_PALETTE: Record<
  FoodVisualKind,
  { bg: string; accent: string; material: MaterialName }
> = {
  egg: { bg: "rgba(251, 191, 36, 0.16)", accent: "#F59E0B", material: "egg" },
  dairy: {
    bg: "rgba(167, 139, 250, 0.16)",
    accent: "#A78BFA",
    material: "local-drink",
  },
  rice: {
    bg: "rgba(248, 250, 252, 0.12)",
    accent: "#E2E8F0",
    material: "rice-bowl",
  },
  noodle: {
    bg: "rgba(251, 146, 60, 0.16)",
    accent: "#FB923C",
    material: "ramen-dining",
  },
  bread: {
    bg: "rgba(217, 119, 6, 0.16)",
    accent: "#D97706",
    material: "bakery-dining",
  },
  poultry: {
    bg: "rgba(249, 115, 22, 0.16)",
    accent: "#F97316",
    material: "kebab-dining",
  },
  meat: {
    bg: "rgba(239, 68, 68, 0.16)",
    accent: "#EF4444",
    material: "lunch-dining",
  },
  fish: {
    bg: "rgba(56, 189, 248, 0.16)",
    accent: "#38BDF8",
    material: "set-meal",
  },
  soy: { bg: "rgba(234, 179, 8, 0.16)", accent: "#EAB308", material: "grain" },
  veggie: {
    bg: "rgba(34, 197, 94, 0.16)",
    accent: "#22C55E",
    material: "eco",
  },
  fruit: {
    bg: "rgba(244, 63, 94, 0.16)",
    accent: "#F43F5E",
    material: "local-florist",
  },
  coffee_tea: {
    bg: "rgba(180, 83, 9, 0.18)",
    accent: "#D97706",
    material: "local-cafe",
  },
  snack: {
    bg: "rgba(192, 132, 252, 0.16)",
    accent: "#C084FC",
    material: "cookie",
  },
  meal: {
    bg: "rgba(34, 197, 94, 0.14)",
    accent: "#4ADE80",
    material: "restaurant",
  },
};

/**
 * Renders a food-specific 34x34 illustrated badge (bespoke SVGs for staple
 * eggs/dairy/rice/fruits/drinks + clear Material food icons for other meals).
 */
export function FoodIconBadge({
  foodName,
  size = 36,
}: {
  foodName: string;
  size?: number;
}) {
  const { isDark } = useAppTheme();
  const kind = inferFoodVisualKind(foodName);
  const spec = KIND_PALETTE[kind];

  const riceAccent = isDark ? "#E2E8F0" : "#475569";

  return (
    <View
      style={[
        styles.iconWrap,
        {
          width: size,
          height: size,
        },
      ]}
    >
      {kind === "egg" ? (
        <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 24 24">
          <Path
            d="M12 3C8.5 3 6 8.2 6 13.5C6 18.1 8.7 21 12 21C15.3 21 18 18.1 18 13.5C18 8.2 15.5 3 12 3Z"
            fill="#FEF3C7"
            stroke="#D97706"
            strokeWidth="1.3"
          />
          <Circle cx="12" cy="14" r="3.6" fill="#F59E0B" />
        </Svg>
      ) : kind === "dairy" ? (
        <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 24 24">
          <Path
            d="M7 6h10l-1.2 13a2 2 0 0 1-2 1.8h-3.6a2 2 0 0 1-2-1.8L7 6z"
            fill="#EDE9FE"
            stroke="#7C3AED"
            strokeWidth="1.2"
          />
          <Path
            d="M8 10.5h8l-.7 8a1.5 1.5 0 0 1-1.5 1.3h-3.6a1.5 1.5 0 0 1-1.5-1.3L8 10.5z"
            fill="#8B5CF6"
          />
          <Ellipse
            cx="12"
            cy="6"
            rx="5"
            ry="1.6"
            fill="#F5F3FF"
            stroke="#7C3AED"
            strokeWidth="1.1"
          />
        </Svg>
      ) : kind === "rice" ? (
        <Svg width={size * 0.74} height={size * 0.74} viewBox="0 0 24 24">
          <Path
            d="M5 12c0-3.2 3.1-5.5 7-5.5s7 2.3 7 5.5H5z"
            fill={riceAccent}
            stroke={isDark ? "#94A3B8" : "#64748B"}
            strokeWidth="0.9"
          />
          <Path d="M4 12.5h16a8 8 0 0 1-16 0z" fill="#22C55E" />
          <Rect x="8.5" y="18.8" width="7" height="1.8" rx="0.9" fill="#16A34A" />
        </Svg>
      ) : (
        <MaterialIcons
          name={spec.material}
          size={Math.round(size * 0.66)}
          color={spec.accent}
        />
      )}
    </View>
  );
}

/**
 * Iconized macro summary row (Blue Protein, Amber Carbs, Red Fat) without
 * verbose labels, matching compact mobile food cards.
 */
export function CompactMacroIcons({
  proteinG,
  carbsG,
  fatG,
  onFrostedSky = false,
}: {
  proteinG: number;
  carbsG: number;
  fatG: number;
  onFrostedSky?: boolean;
}) {
  const { isDark, palette } = useAppTheme();
  const proteinColor = onFrostedSky
    ? "#38BDF8"
    : isDark
      ? "#38BDF8"
      : "#0284C7";
  const carbsColor = onFrostedSky
    ? "#FBBF24"
    : isDark
      ? "#FBBF24"
      : "#B45309";
  const fatColor = onFrostedSky
    ? "#FCA5A5"
    : isDark
      ? "#F87171"
      : "#DC2626";
  const labelColor = onFrostedSky
    ? "rgba(241, 245, 249, 0.80)"
    : palette.textSubtle;

  const formatG = (val: number) => `${Math.round(val * 10) / 10}g`;

  const macros = [
    { key: "P", icon: "fitness-center" as const, color: proteinColor, val: proteinG },
    { key: "K", icon: "grain" as const, color: carbsColor, val: carbsG },
    { key: "L", icon: "water-drop" as const, color: fatColor, val: fatG },
  ] as const;

  return (
    <View style={styles.macroRow}>
      {macros.map((m) => (
        <View key={m.key} style={styles.macroPill}>
          <MaterialIcons name={m.icon} size={12} color={m.color} />
          <ThemedText
            variant="caption"
            style={[styles.tabularNum, { color: m.color, fontWeight: "700" }]}
          >
            {formatG(m.val)}
          </ThemedText>
          <ThemedText variant="caption" style={{ color: labelColor, fontSize: 10 }}>
            {m.key}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    borderRadius: radius.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  macroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
    flexWrap: "wrap",
  },
  macroPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
});
