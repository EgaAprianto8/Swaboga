import type { ReactNode } from "react";
import type { ColorValue } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import { useAppTheme } from "@/hooks/use-theme-mode";

const GLYPHS = {
  home: (
    <>
      <Path d="M4 11.500 12 4.500l8 7V20h-5.500v-5.500h-5V20H4z" />
    </>
  ),
  fork: (
    <>
      <Path d="M7 3v7a2.500 2.500 0 0 0 5 0V3M9.500 3v18M17 21v-7h-2.500c0-6 1-9.500 2.500-11z" />
    </>
  ),
  chart: (
    <>
      <Path d="M5 20v-7M12 20V5M19 20v-11" />
    </>
  ),
  user: (
    <>
      <Circle cx="12" cy="8" r="4" />
      <Path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6" />
    </>
  ),
  camera: (
    <>
      <Path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z" />
      <Circle cx="12" cy="13" r="3.500" />
    </>
  ),
  sliders: (
    <>
      <Path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <Circle cx="15" cy="7" r="2" />
      <Circle cx="9" cy="17" r="2" />
    </>
  ),
  back: (
    <>
      <Path d="M14.500 5.500 8 12l6.500 6.500" />
    </>
  ),
  down: (
    <>
      <Path d="m6.500 9.500 5.500 5.500 5.500-5.500" />
    </>
  ),
  up: (
    <>
      <Path d="m6.500 14.500 5.500-5.500 5.500 5.500" />
    </>
  ),
  plus: (
    <>
      <Path d="M12 5.500v13M5.500 12h13" />
    </>
  ),
  minus: (
    <>
      <Path d="M5.500 12h13" />
    </>
  ),
  barcode: (
    <>
      <Path d="M4 6v12M8 6v12M11 6v12M15 6v12M17.500 6v12M20.500 6v12" />
    </>
  ),
  pen: (
    <>
      <Path d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3" />
    </>
  ),
  check: (
    <>
      <Path d="m6 12.500 4 4 8-9" />
    </>
  ),
  right: (
    <>
      <Path d="M9.500 5.500 16 12l-6.500 6.500" />
    </>
  ),
  trash: (
    <>
      <Path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13" />
    </>
  ),
  flash: (
    <>
      <Path d="M13 3 6 13.500h5L10.500 21 18 10.500h-5z" />
    </>
  ),
  gallery: (
    <>
      <Rect x="4" y="5" width="16" height="14" rx="2.500" />
      <Path d="m5 17 5-5 3.500 3.500L16 13l4 4" />
      <Circle cx="15.500" cy="9" r="1.200" />
    </>
  ),
  moon: (
    <>
      <Path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z" />
    </>
  ),
  sun: (
    <>
      <Circle cx="12" cy="12" r="4" />
      <Path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400" />
    </>
  ),
  key: (
    <>
      <Circle cx="8" cy="15" r="4" />
      <Path d="m11 12 8-8M16 7l3 3" />
    </>
  ),
  bell: (
    <>
      <Path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4" />
    </>
  ),
  cloud: (
    <>
      <Path d="M7 18.500a4 4 0 0 1-.500-8 6 6 0 0 1 11.500 1.500 3.300 3.300 0 0 1-.500 6.500z" />
    </>
  ),
  download: (
    <>
      <Path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 19.500h14" />
    </>
  ),
  widget: (
    <>
      <Rect x="4" y="4" width="16" height="9" rx="2" />
      <Rect x="4" y="16" width="7" height="4" rx="1.500" />
      <Rect x="14" y="16" width="6" height="4" rx="1.500" />
    </>
  ),
  close: (
    <>
      <Path d="M6 6l12 12M18 6 6 18" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof GLYPHS;

/** Line icons on a 24 px grid, drawn with one stroke width. */
export function Icon({
  name,
  size = 22,
  color,
  strokeWidth = 2,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
  strokeWidth?: number;
}) {
  const { palette } = useAppTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G
        fill="none"
        stroke={color ?? palette.text}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {GLYPHS[name]}
      </G>
    </Svg>
  );
}
