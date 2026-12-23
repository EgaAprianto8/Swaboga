import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { type ComponentProps, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  type TextProps,
  type TextStyle,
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

import { radius, spacing } from "@/theme";
import type {
  SwabogaWidgetSnapshot,
  WidgetCalorieState,
  WidgetDayPhase,
} from "@/widgets/swaboga-daily-widget.types";

const CALORIE_RED = "#F87171";
const CALORIE_BAR_RED = "#EF4444";
const WATER_BLUE = "#38BDF8";
const WIDGET_RADIUS = 16;
const DECK_RADIUS = 12;
const PHASE_LABELS: Record<WidgetDayPhase, string> = {
  pagi: "Pagi",
  siang: "Siang",
  malam: "Malam",
};

// The home-screen widget keeps its own look, so its preview uses the system
// font and fixed colours instead of the app theme.
const WIDGET_TYPE = {
  title: { fontSize: 22, fontWeight: "700", letterSpacing: -0.3 },
  caption: { fontSize: 12, fontWeight: "400" },
} as const satisfies Record<string, TextStyle>;

function WidgetText({
  variant,
  style,
  ...props
}: TextProps & { variant: keyof typeof WIDGET_TYPE }) {
  return <Text style={[WIDGET_TYPE[variant], style]} {...props} />;
}

function ProgressBar({
  value,
  max,
  color,
}: {
  value: number;
  max: number;
  color: string;
}) {
  const ratio = Math.min(1, Math.max(0, value / Math.max(1, max)));
  return (
    <View style={styles.track}>
      <View
        style={[
          styles.fill,
          { width: `${Math.round(ratio * 100)}%`, backgroundColor: color },
        ]}
      />
    </View>
  );
}

function MacroRow({
  proteinG,
  carbsG,
  fatG,
}: {
  proteinG: number;
  carbsG: number;
  fatG: number;
}) {
  const macros: {
    key: string;
    icon: ComponentProps<typeof MaterialIcons>["name"];
    color: string;
    grams: number;
  }[] = [
    { key: "P", icon: "fitness-center", color: "#38BDF8", grams: proteinG },
    { key: "K", icon: "grain", color: "#FBBF24", grams: carbsG },
    { key: "L", icon: "water-drop", color: "#FCA5A5", grams: fatG },
  ];
  return (
    <View style={styles.macroRow}>
      {macros.map((macro) => (
        <View key={macro.key} style={styles.macroPill}>
          <MaterialIcons name={macro.icon} size={12} color={macro.color} />
          <WidgetText
            variant="caption"
            style={[styles.tabularNum, { color: macro.color, fontWeight: "700" }]}
          >
            {`${Math.round(macro.grams * 10) / 10}g`}
          </WidgetText>
          <WidgetText
            variant="caption"
            style={{ color: "rgba(241, 245, 249, 0.80)", fontSize: 10 }}
          >
            {macro.key}
          </WidgetText>
        </View>
      ))}
    </View>
  );
}

function getWebBackdropBlurStyle(blurPx: number): ViewStyle | undefined {
  if (Platform.OS !== "web") {
    return undefined;
  }
  return {
    backdropFilter: `blur(${blurPx}px)`,
    WebkitBackdropFilter: `blur(${blurPx}px)`,
  } as unknown as ViewStyle;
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
  const [cardSize, setCardSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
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
            <WidgetText
              variant="caption"
              style={{ color: "#FFFFFF", fontWeight: "700" }}
            >
              {PHASE_LABELS[snapshot.dayPhase]}
            </WidgetText>
          </View>
          <View style={[styles.glassBadge, webGlassPillStyle]}>
            <WidgetText
              variant="caption"
              style={{ color: badgeInfo.color, fontWeight: "700" }}
            >
              {badgeInfo.text}
            </WidgetText>
          </View>
        </View>

        <WidgetText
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
        </WidgetText>
        <WidgetText
          variant="caption"
          style={[styles.heroSubtextShadow, { color: "rgba(241, 245, 249, 0.92)" }]}
        >
          {snapshot.calorieState === "empty"
            ? "Ketuk untuk mencatat makanan pertama"
            : `${snapshot.weeklyStreak} minggu · ${snapshot.nextReminderLabel}`}
        </WidgetText>
      </View>

      {/* Unified Frosted Glass Deck for bars & iconized macros */}
      <View style={[styles.frostedDeck, webGlassDeckStyle]}>
        <View style={styles.dualBars}>
          <View style={styles.barGroup}>
            <View style={styles.rowBetween}>
              <View style={styles.barLabelRow}>
                <MaterialIcons name="local-fire-department" size={14} color={CALORIE_RED} />
                <WidgetText
                  variant="caption"
                  style={{ color: CALORIE_RED, fontWeight: "700" }}
                >
                  Kalori
                </WidgetText>
              </View>
              <WidgetText
                variant="caption"
                style={[styles.tabularNum, { color: "#F8FAFC", fontWeight: "600" }]}
              >
                {snapshot.caloriesConsumed} / {snapshot.targetCalories} kkal
              </WidgetText>
            </View>
            <ProgressBar
              value={snapshot.caloriesConsumed}
              max={snapshot.targetCalories}
              color={CALORIE_BAR_RED}
            />
          </View>

          <View style={styles.barGroup}>
            <View style={styles.rowBetween}>
              <View style={styles.barLabelRow}>
                <MaterialIcons name="water-drop" size={14} color={WATER_BLUE} />
                <WidgetText
                  variant="caption"
                  style={{ color: WATER_BLUE, fontWeight: "700" }}
                >
                  Hidrasi
                </WidgetText>
              </View>
              <WidgetText
                variant="caption"
                style={[styles.tabularNum, { color: "#F8FAFC", fontWeight: "600" }]}
              >
                {snapshot.waterMl} / {snapshot.targetWaterMl} ml
              </WidgetText>
            </View>
            <ProgressBar
              value={snapshot.waterMl}
              max={snapshot.targetWaterMl}
              color={WATER_BLUE}
            />
          </View>
        </View>

        <View style={styles.widgetFooter}>
          <MacroRow
            proteinG={snapshot.proteinG}
            carbsG={snapshot.carbsG}
            fatG={snapshot.fatG}
          />
          <WidgetText
            variant="caption"
            style={{ color: "#86EFAC", fontWeight: "700" }}
          >
            Catat +
          </WidgetText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  widgetCard: {
    position: "relative",
    overflow: "hidden",
    borderRadius: WIDGET_RADIUS,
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
    borderRadius: DECK_RADIUS,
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
  track: {
    width: "100%",
    height: 7,
    borderRadius: radius.full,
    backgroundColor: "rgba(255, 255, 255, 0.22)",
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.full,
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
  pressed: {
    opacity: 0.85,
  },
});
