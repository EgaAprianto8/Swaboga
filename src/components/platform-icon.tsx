import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { ComponentProps } from "react";
import type { ColorValue, OpaqueColorValue } from "react-native";

import { useAppTheme } from "@/hooks/use-theme-mode";

type MaterialName = ComponentProps<typeof MaterialIcons>["name"];

interface PlatformIconProps {
  sf: SFSymbol;
  material: MaterialName;
  size?: number;
  color?: ColorValue;
}

export function PlatformIcon({
  sf,
  material,
  size = 20,
  color,
}: PlatformIconProps) {
  const { palette } = useAppTheme();
  const resolvedColor = color ?? palette.text;

  if (process.env.EXPO_OS === "ios") {
    return (
      <SymbolView
        name={sf}
        tintColor={resolvedColor}
        resizeMode="scaleAspectFit"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <MaterialIcons
      name={material}
      size={size}
      color={resolvedColor as string | OpaqueColorValue}
    />
  );
}
