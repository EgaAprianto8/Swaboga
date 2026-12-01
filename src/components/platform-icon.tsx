import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { ComponentProps } from "react";
import type { ColorValue, OpaqueColorValue } from "react-native";

import { colors } from "@/theme";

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
  color = colors.label,
}: PlatformIconProps) {
  if (process.env.EXPO_OS === "ios") {
    return (
      <SymbolView
        name={sf}
        tintColor={color}
        resizeMode="scaleAspectFit"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <MaterialIcons
      name={material}
      size={size}
      color={color as string | OpaqueColorValue}
    />
  );
}
