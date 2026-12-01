import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import type { ActivityLevel, Gender, GoalType } from "@/types/nutrition";

/** Distinct Blue (male) & Pink (female) interactive gender emblems. */
export function GenderIllustration({
  gender,
  active,
  accentColor,
  size = 56,
}: {
  gender: Gender;
  active: boolean;
  accentColor?: string;
  size?: number;
}) {
  const { isDark, palette } = useAppTheme();
  const activeColor =
    accentColor ??
    (gender === "male"
      ? isDark
        ? "#60A5FA"
        : "#2563EB"
      : isDark
        ? "#F472B6"
        : "#DB2777");
  const stroke = active ? activeColor : palette.textMuted;

  if (gender === "male") {
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        {active ? (
          <Circle cx="27" cy="37" r="13" fill={activeColor} opacity={0.14} />
        ) : null}
        <Circle cx="27" cy="37" r="13" stroke={stroke} strokeWidth="3.2" />
        <Path
          d="M36.5 27.5L50 14M40 14H50V24"
          stroke={stroke}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      {active ? (
        <Circle cx="32" cy="24" r="13" fill={activeColor} opacity={0.14} />
      ) : null}
      <Circle cx="32" cy="24" r="13" stroke={stroke} strokeWidth="3.2" />
      <Path
        d="M32 37V52M24.5 45H39.5"
        stroke={stroke}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Distinct background-free activity illustrations for the 5 lifestyle tiers. */
export function ActivityIllustration({
  level,
  active,
  size = 34,
}: {
  level: ActivityLevel;
  active: boolean;
  size?: number;
}) {
  const { palette } = useAppTheme();
  const primary = active ? palette.accentText : palette.textMuted;

  switch (level) {
    case "sedentary":
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <Circle cx="18" cy="12" r="4" stroke={primary} strokeWidth="2.6" />
          <Path
            d="M17 19V30H29V40M11 22V34H25"
            stroke={primary}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case "light":
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <Circle cx="24" cy="10" r="4" stroke={primary} strokeWidth="2.6" />
          <Path
            d="M24 16L22 28L16 39M22 28L30 39M15 23L24 19L32 24"
            stroke={primary}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case "moderate":
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <Circle cx="27" cy="10" r="4" stroke={primary} strokeWidth="2.6" />
          <Path
            d="M25 16L22 26L13 37M22 26L31 32L29 40M15 21L24 18L34 21"
            stroke={primary}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case "active":
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <Path
            d="M9 24H39"
            stroke={primary}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <Rect x="13" y="16" width="4" height="16" rx="2" stroke={primary} strokeWidth="2.5" />
          <Rect x="31" y="16" width="4" height="16" rx="2" stroke={primary} strokeWidth="2.5" />
          <Rect x="7" y="19" width="4" height="10" rx="1.5" stroke={primary} strokeWidth="2.3" />
          <Rect x="37" y="19" width="4" height="10" rx="1.5" stroke={primary} strokeWidth="2.3" />
        </Svg>
      );
    case "very_active":
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <Path
            d="M25 7C25 7 35 16 35 26C35 33.2 29.8 39 23.5 39C17.2 39 12 33.5 12 26.5C12 21.5 15 17 18.5 14.5C18.5 18.5 21 21 21 21C21 15 25 7 25 7Z"
            stroke={primary}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        </Svg>
      );
  }
}

/** Clean background-free goal illustrations for Lose / Maintain / Gain. */
export function GoalIllustration({
  goal,
  active,
  size = 38,
}: {
  goal: GoalType;
  active: boolean;
  size?: number;
}) {
  const { palette } = useAppTheme();
  const primary = active ? palette.accentText : palette.textMuted;

  if (goal === "lose") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <Path
          d="M10 15L21 26L27 20L38 32M31 32H38V25"
          stroke={primary}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  if (goal === "maintain") {
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <Circle cx="24" cy="24" r="14" stroke={primary} strokeWidth="2.8" />
        <Path
          d="M18 24L22 28L30 20"
          stroke={primary}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Path
        d="M10 33L21 22L27 28L38 16M31 16H38V23"
        stroke={primary}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Multi-segment macro proportion ring displaying daily calorie target as the hero centerpiece
 * on the onboarding reveal screen without heavy box outlines.
 */
export function MacroTargetDialSvg({
  dailyCalories,
  proteinG,
  carbsG,
  fatG,
  size = 204,
}: {
  dailyCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  size?: number;
}) {
  const { palette } = useAppTheme();
  const strokeWidth = 11;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const center = size / 2;

  const pKcal = Math.max(1, proteinG * 4);
  const cKcal = Math.max(1, carbsG * 4);
  const fKcal = Math.max(1, fatG * 9);
  const totalKcal = pKcal + cKcal + fKcal;

  const gap = 8;
  const pLen = Math.max(0, (pKcal / totalKcal) * c - gap);
  const cLen = Math.max(0, (cKcal / totalKcal) * c - gap);
  const fLen = Math.max(0, (fKcal / totalKcal) * c - gap);

  const pOffset = 0;
  const cOffset = -(pLen + gap);
  const fOffset = -(pLen + gap + cLen + gap);

  return (
    <View style={[dialStyles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={r}
          stroke={palette.track}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={center}
          cy={center}
          r={r}
          stroke={palette.protein}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${pLen} ${c}`}
          strokeDashoffset={pOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${center} ${center})`}
        />
        <Circle
          cx={center}
          cy={center}
          r={r}
          stroke={palette.carbs}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${cLen} ${c}`}
          strokeDashoffset={cOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${center} ${center})`}
        />
        <Circle
          cx={center}
          cy={center}
          r={r}
          stroke={palette.fat}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${fLen} ${c}`}
          strokeDashoffset={fOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>

      <View style={dialStyles.center}>
        <ThemedText
          variant="largeTitle"
          style={[dialStyles.number, { color: palette.text }]}
        >
          {dailyCalories}
        </ThemedText>
        <ThemedText variant="caption" style={{ color: palette.textMuted }}>
          kkal / hari
        </ThemedText>
      </View>
    </View>
  );
}

const dialStyles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    alignSelf: "center",
  },
  center: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  number: {
    fontSize: 38,
    lineHeight: 42,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
});
