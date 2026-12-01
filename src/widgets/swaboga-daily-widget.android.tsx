import {
  Column,
  LinearProgressIndicator,
  Row,
  Text,
} from "@expo/ui/jetpack-compose";
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  paddingAll,
} from "@expo/ui/jetpack-compose/modifiers";
import { requireOptionalNativeModule } from "expo";
import type { Widget } from "expo-widgets";

import {
  DEFAULT_WIDGET_SNAPSHOT,
  SWABOGA_WIDGET_NAME,
  type SwabogaWidgetSnapshot,
} from "./swaboga-daily-widget.types";

const SwabogaAndroidWidgetLayout = (props: SwabogaWidgetSnapshot) => {
  "widget";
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
      ? "Belum ada catatan kalori"
      : props.calorieState === "over"
        ? `Berlebih +${props.excessCalories} kkal`
        : `${props.remainingCalories} kkal tersisa`;

  return (
    <Column
      verticalArrangement="spaceBetween"
      modifiers={[
        fillMaxSize(),
        cornerRadius(20),
        background(bgColor),
        paddingAll(14),
      ]}
    >
      <Row
        horizontalArrangement="spaceBetween"
        verticalAlignment="center"
        modifiers={[fillMaxWidth()]}
      >
        <Text color="#F3F6FA" style={{ fontSize: 12, fontWeight: "700" }}>
          {`Kaloop · ${phaseLabel} · ${props.weeklyStreak} streak`}
        </Text>
        <Text color="#38BDF8" style={{ fontSize: 11, fontWeight: "700" }}>
          {`${props.waterMl}/${props.targetWaterMl} ml`}
        </Text>
      </Row>

      <Column verticalArrangement={{ spacedBy: 5 }} modifiers={[fillMaxWidth()]}>
        <Text color="#F3F6FA" style={{ fontSize: 19, fontWeight: "700" }}>
          {headline}
        </Text>
        <LinearProgressIndicator
          progress={props.caloriesProgress}
          color="#EF4444"
          trackColor="#2D1B22"
          modifiers={[fillMaxWidth()]}
        />
        <Text color="#FCA5A5" style={{ fontSize: 11, fontWeight: "600" }}>
          {`Kalori ${props.caloriesConsumed} / ${props.targetCalories} kkal`}
        </Text>
        <LinearProgressIndicator
          progress={props.waterProgress}
          color="#38BDF8"
          trackColor="#14293D"
          modifiers={[fillMaxWidth()]}
        />
      </Column>

      <Row
        horizontalArrangement="spaceBetween"
        verticalAlignment="center"
        modifiers={[fillMaxWidth()]}
      >
        <Text color="#CBD5E1" style={{ fontSize: 11, fontWeight: "600" }}>
          {`P ${props.proteinG}g · K ${props.carbsG}g · L ${props.fatG}g`}
        </Text>
        <Text color="#94A3B8" style={{ fontSize: 10 }}>
          {props.nextReminderLabel}
        </Text>
      </Row>
    </Column>
  );
};

let widgetInstance: Widget<SwabogaWidgetSnapshot> | null = null;

function getAndroidWidget(): Widget<SwabogaWidgetSnapshot> | null {
  if (!requireOptionalNativeModule("ExpoWidgets")) {
    return null;
  }
  if (!widgetInstance) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createWidget } = require("expo-widgets") as typeof import("expo-widgets");
    widgetInstance = createWidget(
      SWABOGA_WIDGET_NAME,
      SwabogaAndroidWidgetLayout,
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
  const widget = getAndroidWidget();
  if (!widget) return false;
  widget.updateSnapshot(snapshot);
  return true;
}
