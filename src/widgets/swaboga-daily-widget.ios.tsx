import {
  HStack,
  ProgressView,
  Spacer,
  Text,
  VStack,
} from "@expo/ui/swift-ui";
import {
  containerBackground,
  font,
  foregroundStyle,
  padding,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { requireOptionalNativeModule } from "expo";
import type { Widget, WidgetEnvironment } from "expo-widgets";

import {
  DEFAULT_WIDGET_SNAPSHOT,
  SWABOGA_WIDGET_NAME,
  type SwabogaWidgetSnapshot,
} from "./swaboga-daily-widget.types";

const SwabogaIosWidgetLayout = (
  props: SwabogaWidgetSnapshot,
  environment: WidgetEnvironment
) => {
  "widget";
  const isSmall = environment.widgetFamily === "systemSmall";
  const bgColor =
    props.dayPhase === "pagi"
      ? "#1F160C"
      : props.dayPhase === "siang"
        ? "#0E1D2D"
        : "#0B1020";
  const phaseLabel =
    props.dayPhase === "pagi"
      ? "Pagi"
      : props.dayPhase === "siang"
        ? "Siang"
        : "Malam";
  const headline =
    props.calorieState === "empty"
      ? "Belum dicatat"
      : props.calorieState === "over"
        ? `+${props.excessCalories} kkal lebih`
        : `${props.remainingCalories} kkal tersisa`;

  return (
    <VStack
      alignment="leading"
      spacing={5}
      modifiers={[
        containerBackground(bgColor, "widget"),
        padding({ all: 14 }),
        widgetURL("kaloop://"),
      ]}
    >
      <HStack>
        <Text
          modifiers={[
            font({ size: 11, weight: "bold" }),
            foregroundStyle("#F8FAFC"),
          ]}
        >
          {`Kaloop · ${phaseLabel} · ${props.weeklyStreak} streak`}
        </Text>
        <Spacer />
        {!isSmall ? (
          <Text
            modifiers={[
              font({ size: 11, weight: "semibold" }),
              foregroundStyle("#38BDF8"),
            ]}
          >
            {`${props.waterMl} ml`}
          </Text>
        ) : null}
      </HStack>

      <Text
        modifiers={[
          font({ size: isSmall ? 17 : 20, weight: "bold" }),
          foregroundStyle("#F8FAFC"),
        ]}
      >
        {headline}
      </Text>

      <ProgressView
        value={props.caloriesProgress}
        modifiers={[foregroundStyle("#EF4444")]}
      />
      <ProgressView
        value={props.waterProgress}
        modifiers={[foregroundStyle("#38BDF8")]}
      />

      <Text
        modifiers={[
          font({ size: 11, weight: "medium" }),
          foregroundStyle("#94A3B8"),
        ]}
      >
        {isSmall
          ? `Kal ${props.caloriesConsumed}/${props.targetCalories}`
          : `Kal ${props.caloriesConsumed}/${props.targetCalories} · Air ${props.waterMl}/${props.targetWaterMl} ml`}
      </Text>
    </VStack>
  );
};

let widgetInstance: Widget<SwabogaWidgetSnapshot> | null = null;

function getIosWidget(): Widget<SwabogaWidgetSnapshot> | null {
  if (!requireOptionalNativeModule("ExpoWidgets")) {
    return null;
  }
  if (!widgetInstance) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createWidget } = require("expo-widgets") as typeof import("expo-widgets");
    widgetInstance = createWidget(
      SWABOGA_WIDGET_NAME,
      SwabogaIosWidgetLayout,
      DEFAULT_WIDGET_SNAPSHOT
    );
  }
  return widgetInstance;
}

export function isNativeWidgetSupported(): boolean {
  return Boolean(requireOptionalNativeModule("ExpoWidgets"));
}

export function syncSwabogaWidgetSnapshot(
  snapshot: SwabogaWidgetSnapshot
): boolean {
  const widget = getIosWidget();
  if (!widget) return false;
  widget.updateSnapshot(snapshot);
  return true;
}
