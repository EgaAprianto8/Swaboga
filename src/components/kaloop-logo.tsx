import Svg, { Circle, Path } from "react-native-svg";

interface KaloopLogoProps {
  size?: number;
  color?: string;
}

/**
 * Vector logo mark sourced from cincin-transparan.svg (transparent background).
 */
export function KaloopLogo({ size = 30, color = "#22C55E" }: KaloopLogoProps) {
  return (
    <Svg width={size} height={size} viewBox="170 170 684 684" fill="none">
      <Circle
        cx={512}
        cy={512}
        r={270}
        stroke={color}
        strokeOpacity={0.22}
        strokeWidth={104}
      />
      <Path
        d="M512 242A270 270 0 1 1 242 512"
        stroke={color}
        strokeWidth={104}
        strokeLinecap="round"
      />
      <Circle cx={512} cy={512} r={76} fill={color} />
    </Svg>
  );
}
