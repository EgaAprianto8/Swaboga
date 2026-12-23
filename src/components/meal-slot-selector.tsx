import type { StyleProp, ViewStyle } from "react-native";

import { Segmented, type SegmentOption } from "@/components/controls";
import type { MealType } from "@/types/nutrition";

const OPTIONS: readonly SegmentOption<MealType>[] = [
  { value: "breakfast", label: "Pagi" },
  { value: "lunch", label: "Siang" },
  { value: "snack", label: "Camilan" },
  { value: "dinner", label: "Malam" },
];

export function MealSlotSelector({
  value,
  onChange,
  style,
}: {
  value: MealType;
  onChange: (next: MealType) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Segmented options={OPTIONS} value={value} onChange={onChange} style={style} />
  );
}
