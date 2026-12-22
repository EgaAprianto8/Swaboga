import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline } from "react-native-svg";

import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import type { WeightLog } from "@/types/nutrition";
import type { BmiSummary } from "@/utils/nutrition";

interface WeightAvatarBadgeProps {
  bmiSummary: BmiSummary;
  weightDelta?: number;
  size?: number;
}

/**
 * Lightweight vector character & IMT status-ring avatar that reacts live
 * as the user adjusts their weight or steps toward their goal.
 */
export function WeightAvatarBadge({
  bmiSummary,
  weightDelta = 0,
  size = 58,
}: WeightAvatarBadgeProps) {
  const { palette } = useAppTheme();

  const statusColor =
    bmiSummary.label === "Normal"
      ? palette.accent
      : bmiSummary.label === "Kurus"
        ? "#38BDF8"
        : bmiSummary.label === "Berlebih"
          ? "#F59E0B"
          : palette.danger;

  // Adjust torso silhouette width subtly by BMI range without exaggeration.
  const torsoCurveOffset =
    bmiSummary.label === "Kurus"
      ? 5.5
      : bmiSummary.label === "Normal"
        ? 7.5
        : bmiSummary.label === "Berlebih"
          ? 9.5
          : 11;

  const leftEdge = 24 - torsoCurveOffset;
  const rightEdge = 24 + torsoCurveOffset;
  const hasDelta = Math.abs(weightDelta) >= 0.05;
  const isDown = weightDelta < 0;

  return (
    <View style={[styles.avatarWrap, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Circle
          cx={24}
          cy={24}
          r={21}
          fill={palette.surfaceElevated}
          stroke={statusColor}
          strokeWidth={2.4}
        />
        <Circle
          cx={24}
          cy={24}
          r={18}
          fill={palette.surface}
          stroke={palette.border}
          strokeWidth={0.75}
        />
        {/* Head */}
        <Circle cx={24} cy={17} r={5.4} fill={statusColor} />
        {/* Cheerful minimal eyes & smile contrast dots */}
        <Circle cx={22.2} cy={16.3} r={0.8} fill={palette.surface} />
        <Circle cx={25.8} cy={16.3} r={0.8} fill={palette.surface} />
        <Path
          d="M 22.1 18.4 Q 24 20.1 25.9 18.4"
          stroke={palette.surface}
          strokeWidth={1.1}
          strokeLinecap="round"
          fill="none"
        />
        {/* Shoulders / Torso silhouette */}
        <Path
          d={`M ${leftEdge} 37 C ${leftEdge} 27.5, ${leftEdge + 2} 24.5, 24 24.5 C ${rightEdge - 2} 24.5, ${rightEdge} 27.5, ${rightEdge} 37 Z`}
          fill={statusColor}
          fillOpacity={0.88}
        />
      </Svg>

      <View
        style={[
          styles.deltaCornerBadge,
          {
            backgroundColor: hasDelta
              ? isDown
                ? palette.accent
                : palette.carbs
              : palette.surfaceElevated,
            borderColor: palette.surface,
          },
        ]}
      >
        <PlatformIcon
          sf={
            hasDelta
              ? isDown
                ? "arrow.down"
                : "arrow.up"
              : "checkmark"
          }
          material={
            hasDelta
              ? isDown
                ? "south"
                : "north"
              : "check"
          }
          size={10}
          color={hasDelta ? "#06131D" : palette.textMuted}
        />
      </View>
    </View>
  );
}

interface WeightSparklineChartProps {
  logs: WeightLog[];
  targetWeightKg?: number;
  height?: number;
}

/**
 * Compact responsive SVG sparkline showing chronological weight trend
 * and an optional dashed target-weight baseline.
 */
export function WeightSparklineChart({
  logs,
  targetWeightKg,
  height = 68,
}: WeightSparklineChartProps) {
  const { palette } = useAppTheme();
  const [width, setWidth] = useState(280);

  if (logs.length === 0) {
    return null;
  }

  // Repository orders newest first; display left -> right chronologically (up to 10 points).
  const series = [...logs].slice(0, 10).reverse();
  const weights = series.map((item) => item.weightKg);
  const allValues =
    typeof targetWeightKg === "number" ? [...weights, targetWeightKg] : weights;

  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const pad = Math.max(0.8, (rawMax - rawMin) * 0.22);
  const minVal = rawMin - pad;
  const maxVal = rawMax + pad;
  const span = Math.max(0.5, maxVal - minVal);

  const padX = 12;
  const padY = 10;
  const svgWidth = Math.max(80, width - 20);
  const innerW = Math.max(40, svgWidth - padX * 2);
  const innerH = Math.max(24, height - padY * 2);

  const mapY = (val: number) =>
    padY + ((maxVal - val) / span) * innerH;

  const coords = series.map((point, idx) => {
    const x =
      series.length === 1
        ? padX + innerW / 2
        : padX + (idx / (series.length - 1)) * innerW;
    const y = mapY(point.weightKg);
    return { x, y, point };
  });

  const polylinePoints = coords
    .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");

  const targetY =
    typeof targetWeightKg === "number" ? mapY(targetWeightKg) : null;

  return (
    <View
      onLayout={(e) => {
        const nextW = Math.round(e.nativeEvent.layout.width);
        if (nextW > 40 && nextW !== width) {
          setWidth(nextW);
        }
      }}
      style={[
        styles.sparkCard,
        {
          backgroundColor: palette.surfaceElevated,
          borderColor: palette.border,
        },
      ]}
    >
      <View style={styles.sparkHeader}>
        <ThemedText variant="caption" style={{ fontWeight: "600" }}>
          Tren {series.length} Catatan Terakhir
        </ThemedText>
        {typeof targetWeightKg === "number" ? (
          <ThemedText
            variant="caption"
            style={[styles.tabularNum, { color: palette.accentText }]}
          >
            Garis target: {targetWeightKg} kg
          </ThemedText>
        ) : null}
      </View>

      <Svg width={svgWidth} height={height}>
        {targetY !== null ? (
          <Line
            x1={padX}
            y1={targetY}
            x2={Math.max(padX + 20, svgWidth - padX)}
            y2={targetY}
            stroke={palette.accent}
            strokeOpacity={0.45}
            strokeWidth={1.2}
            strokeDasharray="4 4"
          />
        ) : null}

        {coords.length >= 2 ? (
          <Polyline
            points={polylinePoints}
            fill="none"
            stroke={palette.accent}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {coords.map((c, idx) => {
          const isLatest = idx === coords.length - 1;
          return (
            <Circle
              key={c.point.id}
              cx={c.x}
              cy={c.y}
              r={isLatest ? 4.5 : 3}
              fill={isLatest ? palette.accent : palette.surface}
              stroke={palette.accent}
              strokeWidth={isLatest ? 2 : 1.8}
            />
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  avatarWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  deltaCornerBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  sparkCard: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  sparkHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
});
