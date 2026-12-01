import { useState } from "react";
import {
  type LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import { CompactMacroIcons } from "@/components/food-visuals";
import { PlatformIcon } from "@/components/platform-icon";
import { ProgressBar } from "@/components/progress-bar";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import type { MealReminderSchedule, MealType } from "@/types/nutrition";
import { getMealVisual } from "@/utils/meal-theme";
import { MEAL_OPTIONS } from "@/utils/nutrition";
import { formatReminderTime } from "@/utils/reminders";
import type {
  SwabogaWidgetSnapshot,
  WidgetCalorieState,
  WidgetDayPhase,
} from "@/widgets/swaboga-daily-widget.types";

const CALORIE_RED = "#F87171";
const CALORIE_BAR_RED = "#EF4444";
const WATER_BLUE = "#38BDF8";

function getWebBackdropBlurStyle(blurPx: number): ViewStyle | undefined {
  if (Platform.OS !== "web") {
    return undefined;
  }
  return {
    backdropFilter: `blur(${blurPx}px)`,
    WebkitBackdropFilter: `blur(${blurPx}px)`,
  } as unknown as ViewStyle;
}

function getPhaseVisualMeta(phase: WidgetDayPhase, isDark: boolean) {
  switch (phase) {
    case "pagi":
      return {
        label: "Pagi",
        skyTop: "#38BDF8",
        skyBottom: "#FDE68A",
        hill: "#92400E",
        cardTint: isDark ? "#181512" : "#FFFBEB",
        badgeBg: isDark ? "rgba(251, 191, 36, 0.16)" : "rgba(217, 119, 6, 0.12)",
        badgeText: isDark ? "#FCD34D" : "#B45309",
      };
    case "siang":
      return {
        label: "Siang",
        skyTop: "#0284C7",
        skyBottom: "#BAE6FD",
        hill: "#0369A1",
        cardTint: isDark ? "#111A24" : "#F0F9FF",
        badgeBg: isDark ? "rgba(56, 189, 248, 0.16)" : "rgba(2, 132, 199, 0.12)",
        badgeText: isDark ? "#7DD3FC" : "#0369A1",
      };
    case "malam":
      return {
        label: "Malam",
        skyTop: "#090D1F",
        skyBottom: "#1E1B4B",
        hill: "#070B19",
        cardTint: isDark ? "#0D1120" : "#EEF2FF",
        badgeBg: isDark ? "rgba(129, 140, 248, 0.18)" : "rgba(67, 56, 202, 0.12)",
        badgeText: isDark ? "#A5B4FC" : "#3730A3",
      };
  }
}

export function SwabogaSkySceneSvg({
  phase,
  width = 104,
  height = 58,
  idSuffix = "main",
}: {
  phase: WidgetDayPhase;
  width?: number;
  height?: number;
  idSuffix?: string;
}) {
  const { isDark } = useAppTheme();
  const visual = getPhaseVisualMeta(phase, isDark);
  const gradId = `sky-grad-${phase}-${idSuffix}`;

  return (
    <Svg width={width} height={height} viewBox="0 0 104 58">
      <Defs>
        <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={visual.skyTop} />
          <Stop offset="100%" stopColor={visual.skyBottom} />
        </LinearGradient>
      </Defs>

      <Rect x="0" y="0" width="104" height="58" rx="14" fill={`url(#${gradId})`} />

      {phase === "pagi" ? (
        <G>
          {/* Rising golden morning sun & horizon glow */}
          <Circle cx="68" cy="36" r="19" fill="#F59E0B" opacity={0.28} />
          <Circle cx="68" cy="36" r="12" fill="#FBBF24" />
          <Path
            d="M46 36h6M84 36h6M68 15v5M53 22l4 3M83 22l-4 3"
            stroke="#FDE68A"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Path
            d="M0 44 Q 32 34, 60 43 T 104 40 L 104 58 L 0 58 Z"
            fill={visual.hill}
            opacity={0.85}
          />
        </G>
      ) : phase === "siang" ? (
        <G>
          {/* Radiant noon sun + layered crisp cloud */}
          <Circle cx="76" cy="18" r="15" fill="#FBBF24" opacity={0.26} />
          <Circle cx="76" cy="18" r="9.5" fill="#FACC15" />
          <Path
            d="M22 40h28a7 7 0 0 0 0-14 9 9 0 0 0-17-2 8 8 0 0 0-11 16z"
            fill="#FFFFFF"
            opacity={isDark ? 0.85 : 0.96}
          />
          <Circle cx="52" cy="16" r="1.5" fill="#FFFFFF" opacity={0.45} />
        </G>
      ) : (
        <G>
          {/* Starry midnight sky with glowing crescent moon */}
          <Path
            d="M73 12a12 12 0 1 0 13 18 10 10 0 1 1-13-18z"
            fill="#FDE68A"
          />
          <Circle cx="24" cy="16" r="1.6" fill="#E0E7FF" />
          <Circle cx="38" cy="24" r="1.2" fill="#C7D2FE" opacity={0.85} />
          <Circle cx="50" cy="13" r="1.8" fill="#FEF08A" />
          <Circle cx="16" cy="29" r="1.1" fill="#E0E7FF" opacity={0.75} />
          <Path
            d="M0 46 Q 28 38, 58 45 T 104 42 L 104 58 L 0 58 Z"
            fill={visual.hill}
            opacity={0.92}
          />
        </G>
      )}
    </Svg>
  );
}

function getWidgetBadgeColors(state: WidgetCalorieState): {
  text: string;
  color: string;
} {
  switch (state) {
    case "empty":
      return { text: "Belum dicatat", color: "#E2E8F0" };
    case "over":
      return { text: "Kalori berlebih", color: "#FCA5A5" };
    case "on_target":
      return { text: "Tepat target", color: "#86EFAC" };
    case "under":
      return { text: "Masih kurang", color: "#FDE68A" };
  }
}

function getPhaseBaseColor(phase: WidgetDayPhase): string {
  if (phase === "pagi") return "#0284C7";
  if (phase === "siang") return "#0369A1";
  return "#070B19";
}

/**
 * Full-bleed scenic sky backdrop spanning the entire widget card with layered
 * clouds, sun/moon celestial art, horizon hills, and an atmospheric directional
 * scrim so white foreground typography stays vivid and crisp across all phases.
 */
function SwabogaFullCardSkySvg({
  phase,
  idSuffix = "card",
  width = "100%",
  height = "100%",
}: {
  phase: WidgetDayPhase;
  idSuffix?: string;
  width?: number | `${number}%`;
  height?: number | `${number}%`;
}) {
  const gradId = `full-sky-${phase}-${idSuffix}`;
  const scrimId = `full-scrim-${phase}-${idSuffix}`;
  const glowId = `full-glow-${phase}-${idSuffix}`;

  const skyStops =
    phase === "pagi"
      ? { top: "#0284C7", mid: "#38BDF8", bottom: "#FDE68A" }
      : phase === "siang"
        ? { top: "#0369A1", mid: "#0EA5E9", bottom: "#BAE6FD" }
        : { top: "#060919", mid: "#111633", bottom: "#1E1B4B" };

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width={width}
        height={height}
        viewBox="0 0 360 240"
        preserveAspectRatio="xMidYMid slice"
      >
      <Defs>
        <LinearGradient id={gradId} x1="0" y1="0" x2="0.2" y2="1">
          <Stop offset="0%" stopColor={skyStops.top} />
          <Stop offset="55%" stopColor={skyStops.mid} />
          <Stop offset="100%" stopColor={skyStops.bottom} />
        </LinearGradient>
        <LinearGradient id={scrimId} x1="0" y1="0" x2="1" y2="0.8">
          <Stop offset="0%" stopColor="#060B18" stopOpacity={0.58} />
          <Stop offset="58%" stopColor="#060B18" stopOpacity={0.28} />
          <Stop offset="100%" stopColor="#060B18" stopOpacity={0.08} />
        </LinearGradient>
        <LinearGradient id={glowId} x1="0" y1="1" x2="0" y2="0">
          <Stop
            offset="0%"
            stopColor={phase === "pagi" ? "#FB923C" : phase === "siang" ? "#7DD3FC" : "#312E81"}
            stopOpacity={0.42}
          />
          <Stop offset="100%" stopColor="#000000" stopOpacity={0} />
        </LinearGradient>
      </Defs>

      {/* Sky Canvas */}
      <Rect x="0" y="0" width="360" height="240" fill={`url(#${gradId})`} />

      {phase === "pagi" ? (
        <G>
          {/* Sunrise horizon warmth & luminous rising sun */}
          <Rect x="0" y="90" width="360" height="150" fill={`url(#${glowId})`} />
          <Circle cx="294" cy="72" r="56" fill="#FDE68A" opacity={0.22} />
          <Circle cx="294" cy="72" r="34" fill="#FBBF24" opacity={0.42} />
          <Circle cx="294" cy="72" r="22" fill="#FDE047" />
          <Path
            d="M254 72h10M324 72h10M294 34v10M265 45l7 7M323 45l-7 7"
            stroke="#FEF08A"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity={0.85}
          />
          {/* Drifting warm mist clouds */}
          <Path
            d="M170 62h54a10 10 0 0 0 0-20 14 14 0 0 0-26-4 11 11 0 0 0-28 24z"
            fill="#FFFBEB"
            opacity={0.45}
          />
          {/* Layered rolling morning hills */}
          <Path
            d="M0 165 Q 85 130, 185 162 T 360 148 L 360 240 L 0 240 Z"
            fill="#92400E"
            opacity={0.45}
          />
          <Path
            d="M0 192 Q 115 162, 230 190 T 360 178 L 360 240 L 0 240 Z"
            fill="#78350F"
            opacity={0.62}
          />
        </G>
      ) : phase === "siang" ? (
        <G>
          {/* Crisp midday sun + soft halo */}
          <Circle cx="300" cy="48" r="46" fill="#FEF08A" opacity={0.22} />
          <Circle cx="300" cy="48" r="28" fill="#FDE047" opacity={0.45} />
          <Circle cx="300" cy="48" r="19" fill="#FACC15" />
          {/* Layered drifting cumulus clouds */}
          <Path
            d="M210 88h70a13 13 0 0 0 0-26 17 17 0 0 0-33-5 14 14 0 0 0-37 31z"
            fill="#FFFFFF"
            opacity={0.82}
          />
          <Path
            d="M138 56h40a8 8 0 0 0 0-16 10 10 0 0 0-19-3 9 9 0 0 0-21 19z"
            fill="#FFFFFF"
            opacity={0.42}
          />
          {/* Distant coastal hill silhouette */}
          <Path
            d="M0 176 Q 105 148, 220 172 T 360 158 L 360 240 L 0 240 Z"
            fill="#0369A1"
            opacity={0.42}
          />
          <Path
            d="M0 198 Q 130 176, 260 196 T 360 186 L 360 240 L 0 240 Z"
            fill="#075985"
            opacity={0.55}
          />
        </G>
      ) : (
        <G>
          {/* Ambient moonlight halo & glowing crescent moon */}
          <Rect x="0" y="90" width="360" height="150" fill={`url(#${glowId})`} />
          <Circle cx="298" cy="48" r="40" fill="#818CF8" opacity={0.14} />
          <Path
            d="M294 26a20 20 0 1 0 22 30 16 16 0 1 1-22-30z"
            fill="#FEF08A"
          />
          {/* Starry constellations */}
          <Circle cx="184" cy="28" r="1.6" fill="#E0E7FF" opacity={0.9} />
          <Circle cx="224" cy="52" r="2" fill="#FEF08A" opacity={0.85} />
          <Circle cx="246" cy="24" r="1.2" fill="#C7D2FE" opacity={0.8} />
          <Circle cx="152" cy="64" r="1.4" fill="#E0E7FF" opacity={0.65} />
          <Circle cx="332" cy="86" r="1.5" fill="#E0E7FF" opacity={0.75} />
          <Ellipse cx="240" cy="84" rx="44" ry="11" fill="#312E81" opacity={0.25} />
          {/* Nighttime ridges */}
          <Path
            d="M0 175 Q 95 145, 210 174 T 360 160 L 360 240 L 0 240 Z"
            fill="#0F172A"
            opacity={0.72}
          />
          <Path
            d="M0 198 Q 125 178, 250 198 T 360 186 L 360 240 L 0 240 Z"
            fill="#070B19"
            opacity={0.88}
          />
        </G>
      )}

      {/* Atmospheric left-to-right contrast scrim for legible foreground text */}
      <Rect x="0" y="0" width="360" height="240" fill={`url(#${scrimId})`} />
    </Svg>
    </View>
  );
}

/**
 * Atmospheric sky SVG framed specifically for the slim Beranda widget ratio
 * (~2:1, viewBox 360x180) so moon/sun, stars, clouds, aurora glow, and mountain
 * silhouettes remain 100% visible around the centered CTA pill without clipping.
 */
function SwabogaSlimSkySvg({
  phase,
  idSuffix = "slim",
  width = "100%",
  height = "100%",
}: {
  phase: WidgetDayPhase;
  idSuffix?: string;
  width?: number | `${number}%`;
  height?: number | `${number}%`;
}) {
  const gradId = `slim-sky-${phase}-${idSuffix}`;
  const scrimId = `slim-scrim-${phase}-${idSuffix}`;
  const glowId = `slim-glow-${phase}-${idSuffix}`;

  const skyStops =
    phase === "pagi"
      ? { top: "#0369A1", mid: "#38BDF8", bottom: "#FDE68A" }
      : phase === "siang"
        ? { top: "#0369A1", mid: "#0EA5E9", bottom: "#BAE6FD" }
        : { top: "#050816", mid: "#131942", bottom: "#2A1F5D" };

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width={width}
        height={height}
        viewBox="0 0 360 180"
        preserveAspectRatio="xMidYMid slice"
      >
      <Defs>
        <LinearGradient id={gradId} x1="0" y1="0" x2="0.15" y2="1">
          <Stop offset="0%" stopColor={skyStops.top} />
          <Stop offset="58%" stopColor={skyStops.mid} />
          <Stop offset="100%" stopColor={skyStops.bottom} />
        </LinearGradient>
        <LinearGradient id={scrimId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#050914" stopOpacity={0.22} />
          <Stop offset="50%" stopColor="#050914" stopOpacity={0.34} />
          <Stop offset="100%" stopColor="#050914" stopOpacity={0.48} />
        </LinearGradient>
        <LinearGradient id={glowId} x1="0" y1="1" x2="0" y2="0">
          <Stop
            offset="0%"
            stopColor={
              phase === "pagi"
                ? "#FB923C"
                : phase === "siang"
                  ? "#7DD3FC"
                  : "#4F46E5"
            }
            stopOpacity={0.45}
          />
          <Stop offset="100%" stopColor="#000000" stopOpacity={0} />
        </LinearGradient>
      </Defs>

      <Rect x="0" y="0" width="360" height="180" fill={`url(#${gradId})`} />

      {phase === "pagi" ? (
        <G>
          <Rect x="0" y="65" width="360" height="115" fill={`url(#${glowId})`} />
          <Circle cx="304" cy="46" r="46" fill="#FDE68A" opacity={0.22} />
          <Circle cx="304" cy="46" r="28" fill="#FBBF24" opacity={0.44} />
          <Circle cx="304" cy="46" r="18" fill="#FDE047" />
          <Path
            d="M272 46h8M328 46h8M304 16v8M281 25l6 6M327 25l-6 6"
            stroke="#FEF08A"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity={0.9}
          />
          <Path
            d="M24 54h52a9 9 0 0 0 0-18 12 12 0 0 0-24-4 10 10 0 0 0-28 22z"
            fill="#FFFBEB"
            opacity={0.45}
          />
          <Path
            d="M196 42h44a8 8 0 0 0 0-16 10 10 0 0 0-20-3 8 8 0 0 0-24 19z"
            fill="#FFFBEB"
            opacity={0.34}
          />
          <Path
            d="M0 132 Q 82 104, 182 130 T 360 118 L 360 180 L 0 180 Z"
            fill="#92400E"
            opacity={0.48}
          />
          <Path
            d="M0 152 Q 112 128, 232 150 T 360 140 L 360 180 L 0 180 Z"
            fill="#78350F"
            opacity={0.68}
          />
        </G>
      ) : phase === "siang" ? (
        <G>
          <Rect x="0" y="70" width="360" height="110" fill={`url(#${glowId})`} />
          <Circle cx="304" cy="42" r="40" fill="#FEF08A" opacity={0.24} />
          <Circle cx="304" cy="42" r="25" fill="#FDE047" opacity={0.45} />
          <Circle cx="304" cy="42" r="16" fill="#FACC15" />
          <Path
            d="M26 56h64a11 11 0 0 0 0-22 15 15 0 0 0-30-5 12 12 0 0 0-34 27z"
            fill="#FFFFFF"
            opacity={0.78}
          />
          <Path
            d="M204 72h54a10 10 0 0 0 0-20 13 13 0 0 0-26-4 11 11 0 0 0-28 24z"
            fill="#FFFFFF"
            opacity={0.62}
          />
          <Path
            d="M0 132 Q 100 108, 214 130 T 360 116 L 360 180 L 0 180 Z"
            fill="#0369A1"
            opacity={0.45}
          />
          <Path
            d="M0 154 Q 124 134, 256 152 T 360 142 L 360 180 L 0 180 Z"
            fill="#075985"
            opacity={0.62}
          />
        </G>
      ) : (
        <G>
          <Rect x="0" y="62" width="360" height="118" fill={`url(#${glowId})`} />
          {/* Ambient moonlight halo & glowing crescent moon */}
          <Circle cx="304" cy="44" r="36" fill="#818CF8" opacity={0.18} />
          <Circle cx="304" cy="44" r="22" fill="#A5B4FC" opacity={0.14} />
          <Path
            d="M298 25a18 18 0 1 0 20 27 14.5 14.5 0 1 1-20-27z"
            fill="#FEF08A"
          />
          {/* Balanced starry sky across left, upper-center & right */}
          <Circle cx="34" cy="30" r="1.8" fill="#E0E7FF" opacity={0.9} />
          <Circle cx="68" cy="52" r="1.2" fill="#C7D2FE" opacity={0.75} />
          <Circle cx="104" cy="24" r="2" fill="#FEF08A" opacity={0.88} />
          <Circle cx="142" cy="42" r="1.3" fill="#E0E7FF" opacity={0.7} />
          <Circle cx="192" cy="22" r="1.5" fill="#C7D2FE" opacity={0.82} />
          <Circle cx="236" cy="36" r="1.8" fill="#FEF08A" opacity={0.9} />
          <Circle cx="262" cy="64" r="1.3" fill="#E0E7FF" opacity={0.68} />
          <Circle cx="338" cy="76" r="1.5" fill="#C7D2FE" opacity={0.78} />
          <Circle cx="48" cy="84" r="1.4" fill="#E0E7FF" opacity={0.62} />
          {/* Soft nocturnal cloud drift */}
          <Ellipse cx="96" cy="72" rx="46" ry="11" fill="#312E81" opacity={0.35} />
          <Ellipse cx="268" cy="86" rx="42" ry="10" fill="#312E81" opacity={0.3} />
          {/* Layered night ridges */}
          <Path
            d="M0 130 Q 92 102, 206 130 T 360 116 L 360 180 L 0 180 Z"
            fill="#0F172A"
            opacity={0.76}
          />
          <Path
            d="M0 152 Q 124 134, 250 152 T 360 140 L 360 180 L 0 180 Z"
            fill="#070B19"
            opacity={0.92}
          />
        </G>
      )}

      <Rect x="0" y="0" width="360" height="180" fill={`url(#${scrimId})`} />
    </Svg>
    </View>
  );
}

interface SwabogaSlimMealWidgetCardProps {
  mealType: MealType;
  dayPhase: WidgetDayPhase;
  caloriesConsumed: number;
  targetCalories: number;
  onPress: () => void;
}

/**
 * Compact full-bleed atmospheric sky card (~5% shorter than the main telemetry
 * widget) featuring a centered frosted "Log [Waktu Makan]" pill button and an
 * elevated frosted calorie status pill beneath.
 */
export function SwabogaSlimMealWidgetCard({
  mealType,
  dayPhase,
  caloriesConsumed,
  targetCalories,
  onPress,
}: SwabogaSlimMealWidgetCardProps) {
  const [cardSize, setCardSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const webGlassPillStyle = getWebBackdropBlurStyle(12);
  const webGlassHintStyle = getWebBackdropBlurStyle(10);
  const mealLabel =
    MEAL_OPTIONS.find((item) => item.value === mealType)?.label ?? "Makan";
  const mealVisual = getMealVisual(mealType, "dark");
  const safeTarget = targetCalories > 0 ? targetCalories : 2000;
  const remaining = Math.max(Math.round(targetCalories - caloriesConsumed), 0);
  const excess = Math.max(Math.round(caloriesConsumed - targetCalories), 0);
  const pct = Math.round((caloriesConsumed / safeTarget) * 100);
  const progressRatio = Math.min(1, Math.max(0, caloriesConsumed / safeTarget));

  const statusPrimary =
    caloriesConsumed <= 0
      ? `Target ${Math.round(targetCalories)} kkal`
      : excess > 0
        ? `Lebih +${excess} kkal`
        : `Sisa ${remaining} kkal`;

  const statusSecondary =
    caloriesConsumed <= 0 ? "Belum tercatat" : `${pct}% terisi`;

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setCardSize((prev) =>
        prev &&
        Math.abs(prev.width - width) < 1 &&
        Math.abs(prev.height - height) < 1
          ? prev
          : { width, height }
      );
    }
  };

  return (
    <Pressable
      accessibilityLabel={`Log ${mealLabel}`}
      onLayout={handleLayout}
      onPress={onPress}
      style={({ pressed }) => [
        styles.slimWidgetCard,
        { backgroundColor: getPhaseBaseColor(dayPhase) },
        pressed && styles.pressed,
      ]}
    >
      <SwabogaSlimSkySvg
        phase={dayPhase}
        idSuffix={`slim-${mealType}`}
        width={cardSize?.width ?? "100%"}
        height={cardSize?.height ?? "100%"}
      />

      <View style={styles.slimCenterWrap}>
        <View style={[styles.slimActionPill, webGlassPillStyle]}>
          <PlatformIcon
            sf={mealVisual.sf}
            material={mealVisual.material}
            size={18}
            color="#FFFFFF"
          />
          <ThemedText
            variant="subhead"
            style={[styles.heroTextShadow, styles.slimPillLabel]}
          >
            {`Log ${mealLabel}`}
          </ThemedText>
          <PlatformIcon
            sf="plus.circle.fill"
            material="add-circle"
            size={18}
            color="#86EFAC"
          />
        </View>

        <View style={[styles.slimTelemetryPill, webGlassHintStyle]}>
          <View style={styles.slimTelemetryTop}>
            <PlatformIcon
              sf="flame.fill"
              material="local-fire-department"
              size={13}
              color={excess > 0 ? "#FCA5A5" : "#FB923C"}
            />
            <ThemedText
              variant="caption"
              style={[
                styles.tabularNum,
                {
                  color: excess > 0 ? "#FECACA" : "#FFFFFF",
                  fontWeight: "700",
                },
              ]}
            >
              {statusPrimary}
            </ThemedText>
            <View style={styles.slimTelemetryDivider} />
            <ThemedText
              variant="caption"
              style={[
                styles.tabularNum,
                {
                  color: caloriesConsumed <= 0 ? "#BAE6FD" : "#FDBA74",
                  fontWeight: "600",
                },
              ]}
            >
              {statusSecondary}
            </ThemedText>
          </View>
          <View style={styles.slimMiniTrack}>
            <View
              style={[
                styles.slimMiniFill,
                {
                  width: `${Math.round(progressRatio * 100)}%`,
                  backgroundColor: excess > 0 ? "#EF4444" : "#FB923C",
                },
              ]}
            />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

interface SwabogaInteractiveWidgetCardProps {
  snapshot: SwabogaWidgetSnapshot;
  onPress?: () => void;
}

/**
 * Full-bleed atmospheric sky widget card with dynamic Pagi/Siang/Malam SVG art,
 * frosted glass readability panel, orange/red calorie & blue hydration progress bars,
 * and iconized P/K/L macro metrics.
 */
export function SwabogaInteractiveWidgetCard({
  snapshot,
  onPress,
}: SwabogaInteractiveWidgetCardProps) {
  const { isDark } = useAppTheme();
  const [cardSize, setCardSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const phaseVisual = getPhaseVisualMeta(snapshot.dayPhase, isDark);
  const badgeInfo = getWidgetBadgeColors(snapshot.calorieState);
  const webGlassPillStyle = getWebBackdropBlurStyle(10);
  const webGlassDeckStyle = getWebBackdropBlurStyle(14);

  const headline =
    snapshot.calorieState === "empty"
      ? "Belum ada catatan"
      : snapshot.calorieState === "over"
        ? `Berlebih +${snapshot.excessCalories} kkal`
        : snapshot.calorieState === "on_target"
          ? `Pas · Sisa ${snapshot.remainingCalories} kkal`
          : `${snapshot.remainingCalories} kkal tersisa`;

  return (
    <Pressable
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width > 0 && height > 0) {
          setCardSize((prev) =>
            prev &&
            Math.abs(prev.width - width) < 1 &&
            Math.abs(prev.height - height) < 1
              ? prev
              : { width, height }
          );
        }
      }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.widgetCard,
        {
          backgroundColor: getPhaseBaseColor(snapshot.dayPhase),
          borderColor:
            snapshot.calorieState === "over"
              ? CALORIE_BAR_RED
              : "rgba(255, 255, 255, 0.20)",
        },
        pressed && onPress && styles.pressed,
      ]}
    >
      <SwabogaFullCardSkySvg
        phase={snapshot.dayPhase}
        idSuffix="widget"
        width={cardSize?.width ?? "100%"}
        height={cardSize?.height ?? "100%"}
      />

      {/* Top headline zone directly over atmospheric sky & subtle contrast scrim */}
      <View style={styles.widgetHeaderBlock}>
        <View style={styles.badgeRow}>
          <View style={[styles.glassBadge, webGlassPillStyle]}>
            <ThemedText
              variant="caption"
              style={{ color: "#FFFFFF", fontWeight: "700" }}
            >
              {phaseVisual.label}
            </ThemedText>
          </View>
          <View style={[styles.glassBadge, webGlassPillStyle]}>
            <ThemedText
              variant="caption"
              style={{ color: badgeInfo.color, fontWeight: "700" }}
            >
              {badgeInfo.text}
            </ThemedText>
          </View>
        </View>

        <ThemedText
          variant="title"
          style={[
            styles.tabularNum,
            styles.heroTextShadow,
            {
              color:
                snapshot.calorieState === "over" ? "#FECACA" : "#FFFFFF",
            },
          ]}
        >
          {headline}
        </ThemedText>
        <ThemedText
          variant="caption"
          style={[styles.heroSubtextShadow, { color: "rgba(241, 245, 249, 0.92)" }]}
        >
          {snapshot.calorieState === "empty"
            ? "Ketuk untuk mencatat makanan pertama"
            : `${snapshot.weeklyStreak} streak · ${snapshot.nextReminderLabel}`}
        </ThemedText>
      </View>

      {/* Unified Frosted Glass Deck for bars & iconized macros */}
      <View style={[styles.frostedDeck, webGlassDeckStyle]}>
        <View style={styles.dualBars}>
          <View style={styles.barGroup}>
            <View style={styles.rowBetween}>
              <View style={styles.barLabelRow}>
                <PlatformIcon
                  sf="flame.fill"
                  material="local-fire-department"
                  size={14}
                  color={CALORIE_RED}
                />
                <ThemedText
                  variant="caption"
                  style={{ color: CALORIE_RED, fontWeight: "700" }}
                >
                  Kalori
                </ThemedText>
              </View>
              <ThemedText
                variant="caption"
                style={[styles.tabularNum, { color: "#F8FAFC", fontWeight: "600" }]}
              >
                {snapshot.caloriesConsumed} / {snapshot.targetCalories} kkal
              </ThemedText>
            </View>
            <ProgressBar
              value={snapshot.caloriesConsumed}
              max={snapshot.targetCalories}
              color={CALORIE_BAR_RED}
              trackColor="rgba(255, 255, 255, 0.22)"
              height={7}
            />
          </View>

          <View style={styles.barGroup}>
            <View style={styles.rowBetween}>
              <View style={styles.barLabelRow}>
                <PlatformIcon
                  sf="drop.fill"
                  material="water-drop"
                  size={14}
                  color={WATER_BLUE}
                />
                <ThemedText
                  variant="caption"
                  style={{ color: WATER_BLUE, fontWeight: "700" }}
                >
                  Hidrasi
                </ThemedText>
              </View>
              <ThemedText
                variant="caption"
                style={[styles.tabularNum, { color: "#F8FAFC", fontWeight: "600" }]}
              >
                {snapshot.waterMl} / {snapshot.targetWaterMl} ml
              </ThemedText>
            </View>
            <ProgressBar
              value={snapshot.waterMl}
              max={snapshot.targetWaterMl}
              color={WATER_BLUE}
              trackColor="rgba(255, 255, 255, 0.22)"
              height={7}
            />
          </View>
        </View>

        <View style={styles.widgetFooter}>
          <CompactMacroIcons
            proteinG={snapshot.proteinG}
            carbsG={snapshot.carbsG}
            fatG={snapshot.fatG}
            onFrostedSky
          />
          <ThemedText
            variant="caption"
            style={{ color: "#86EFAC", fontWeight: "700" }}
          >
            Catat +
          </ThemedText>
        </View>
      </View>
    </Pressable>
  );
}

/**
 * Interactive Notification Banner visual preview showing how meal reminders
 * appear on HP lockscreen/tray with contextual day SVG & remaining calories.
 */
export function NotificationVisualCard({
  schedule,
  snapshot,
}: {
  schedule: MealReminderSchedule;
  snapshot: SwabogaWidgetSnapshot;
}) {
  const { palette } = useAppTheme();
  const phase: WidgetDayPhase =
    schedule.hour >= 5 && schedule.hour < 11
      ? "pagi"
      : schedule.hour >= 11 && schedule.hour < 18
        ? "siang"
        : "malam";

  return (
    <View
      style={[
        styles.notifCard,
        {
          backgroundColor: palette.surfaceElevated,
          borderColor: palette.border,
        },
      ]}
    >
      <SwabogaSkySceneSvg
        phase={phase}
        width={62}
        height={52}
        idSuffix={`notif-${schedule.id}`}
      />
      <View style={styles.notifBody}>
        <View style={styles.rowBetween}>
          <ThemedText variant="subhead" style={{ fontWeight: "700" }}>
            Waktunya {schedule.label}
          </ThemedText>
          <ThemedText variant="caption" style={styles.tabularNum}>
            {formatReminderTime(schedule.hour, schedule.minute)}
          </ThemedText>
        </View>
        <ThemedText variant="caption" numberOfLines={2}>
          {schedule.id === "water"
            ? `Hidrasi hari ini ${snapshot.waterMl}/${snapshot.targetWaterMl} ml. Tambah minum segelas yuk!`
            : snapshot.calorieState === "empty"
              ? "Belum ada catatan hari ini. Ketuk untuk mulai isi asupan."
              : snapshot.calorieState === "over"
                ? `Total ${snapshot.caloriesConsumed} kkal hari ini (+${snapshot.excessCalories} kkal dari target).`
                : `Masih tersisa ${snapshot.remainingCalories} kkal dari target ${snapshot.targetCalories} kkal.`}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slimWidgetCard: {
    position: "relative",
    overflow: "hidden",
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.24)",
    minHeight: 196,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  slimCenterWrap: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  slimActionPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs + 3,
    backgroundColor: "rgba(9, 16, 30, 0.54)",
    borderColor: "rgba(255, 255, 255, 0.30)",
    borderWidth: 1,
    borderRadius: radius.full,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
  },
  slimPillLabel: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  slimTelemetryPill: {
    backgroundColor: "rgba(7, 11, 25, 0.62)",
    borderColor: "rgba(255, 255, 255, 0.18)",
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    gap: 5,
    minWidth: 185,
  },
  slimTelemetryTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  slimTelemetryDivider: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.36)",
  },
  slimMiniTrack: {
    height: 3,
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    borderRadius: radius.full,
    overflow: "hidden",
  },
  slimMiniFill: {
    height: "100%",
    borderRadius: radius.full,
  },
  widgetCard: {
    position: "relative",
    overflow: "hidden",
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.md,
  },
  widgetHeaderBlock: {
    gap: 4,
    paddingRight: 76,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  glassBadge: {
    backgroundColor: "rgba(9, 15, 29, 0.48)",
    borderColor: "rgba(255, 255, 255, 0.22)",
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  heroTextShadow: {
    textShadowColor: "rgba(0, 0, 0, 0.45)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  heroSubtextShadow: {
    textShadowColor: "rgba(0, 0, 0, 0.35)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  frostedDeck: {
    backgroundColor: "rgba(9, 16, 30, 0.56)",
    borderColor: "rgba(255, 255, 255, 0.18)",
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: "continuous",
    padding: spacing.sm + 4,
    gap: spacing.sm + 2,
  },
  dualBars: {
    gap: spacing.sm,
  },
  barGroup: {
    gap: 4,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  barLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  widgetFooter: {
    paddingTop: spacing.xs + 2,
    borderTopColor: "rgba(255, 255, 255, 0.16)",
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  notifCard: {
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.sm + 2,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
  },
  notifBody: {
    flex: 1,
    gap: 2,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  pressed: {
    opacity: 0.85,
  },
});
