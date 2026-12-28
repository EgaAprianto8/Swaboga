import { useEffect, useId } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { ClipPath, Defs, Image, Path } from "react-native-svg";

import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { CAMERA } from "@/theme";
import {
  boundsOf,
  type Outline,
  type PhotoOutlines,
  toSvgPath,
} from "@/utils/photo-outlines";

const PULSE_MS = 900;
const LABEL_WIDTH = 150;
const LABEL_HEIGHT = 26;
/** Lower part of the photo that the sheet with results covers. */
const COVERED_HEIGHT = 22;
/** Border around a cut-out, as a share of its longest side. */
const CUTOUT_BORDER = 0.05;

export interface FoodLabel {
  key: number;
  name: string;
  outlines: readonly Outline[];
}

/** Darkens a photo except for its foods, and names them once they are known. */
export function FoodSpotlight({
  photo,
  labels,
  width,
  height,
  busy,
}: {
  photo: PhotoOutlines;
  labels: readonly FoodLabel[];
  /** Size of the view, which the photo covers. */
  width: number;
  height: number;
  busy: boolean;
}) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = busy
      ? withRepeat(
          withTiming(0.35, {
            duration: PULSE_MS,
            easing: Easing.inOut(Easing.quad),
          }),
          -1,
          true
        )
      : withTiming(1);
  }, [busy, pulse]);
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  const scale = Math.max(width / photo.width, height / photo.height);
  const left = (width - photo.width * scale) / 2;
  const top = (height - photo.height * scale) / 2;
  const linked = labels.flatMap(({ outlines }) =>
    outlines.length > 0 ? [outlines] : []
  );
  const foods = (linked.length > 0 ? linked : photo.foods).map(toSvgPath);
  const canvas = {
    width,
    height,
    viewBox: `0 0 ${photo.width} ${photo.height}`,
    preserveAspectRatio: "xMidYMid slice",
  };

  return (
    <Animated.View
      entering={FadeIn.duration(350)}
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      <Svg {...canvas}>
        <Path
          d={`M0 0H${photo.width}V${photo.height}H0Z${foods.join("")}`}
          fill={CAMERA.bg}
          fillOpacity={0.55}
          fillRule="evenodd"
        />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, pulseStyle]}>
        <Svg {...canvas}>
          {foods.map((path, index) => (
            <Path
              key={index}
              d={path}
              fill="none"
              stroke={CAMERA.highlight}
              strokeWidth={2.5 / scale}
              strokeLinejoin="round"
            />
          ))}
        </Svg>
      </Animated.View>
      {labels.map(({ key, name, outlines }) => {
        if (outlines.length === 0) return null;
        const bounds = boundsOf(outlines);
        const x = left + ((bounds[0] + bounds[2]) / 2) * scale;
        const y = top + bounds[3] * scale;
        return (
          <Animated.View
            key={key}
            entering={FadeIn.delay(150)}
            style={[
              styles.label,
              {
                left: Math.min(
                  width - LABEL_WIDTH,
                  Math.max(0, x - LABEL_WIDTH / 2)
                ),
                top: Math.min(height - COVERED_HEIGHT - LABEL_HEIGHT, y + 2),
              },
            ]}
          >
            <ThemedText
              variant="caption"
              numberOfLines={1}
              style={styles.labelText}
            >
              {name}
            </ThemedText>
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

/** One food cut out of the photo, like a sticker. */
export function FoodCutout({
  photo,
  outlines,
  size,
}: {
  photo: PhotoOutlines;
  outlines: readonly Outline[];
  size: number;
}) {
  const { palette } = useAppTheme();
  const clipId = useId();
  const [left, top, right, bottom] = boundsOf(outlines);
  const border = Math.max(right - left, bottom - top) * CUTOUT_BORDER;
  const path = toSvgPath(outlines);
  return (
    <View accessible={false} style={{ width: size, height: size }}>
      <Svg
        width={size}
        height={size}
        viewBox={[
          left - 1.5 * border,
          top - 1.5 * border,
          right - left + 3 * border,
          bottom - top + 3 * border,
        ].join(" ")}
      >
        <Defs>
          <ClipPath id={clipId}>
            <Path d={path} clipRule="evenodd" />
          </ClipPath>
        </Defs>
        <Path
          d={path}
          stroke={palette.inputBorder}
          strokeWidth={3 * border}
          strokeLinejoin="round"
        />
        <Path
          d={path}
          fill="#FFFFFF"
          fillRule="evenodd"
          stroke="#FFFFFF"
          strokeWidth={2 * border}
          strokeLinejoin="round"
        />
        <Image
          href={{ uri: photo.uri }}
          width={photo.width}
          height={photo.height}
          clipPath={`url(#${clipId})`}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    position: "absolute",
    width: LABEL_WIDTH,
    alignItems: "center",
  },
  labelText: {
    maxWidth: "100%",
    height: LABEL_HEIGHT,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 13,
    overflow: "hidden",
    backgroundColor: CAMERA.bg,
    color: CAMERA.text,
    fontWeight: "700",
  },
});
