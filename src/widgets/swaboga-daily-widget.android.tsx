import {
  Box,
  Column,
  Image,
  LinearProgressIndicator,
  Row,
  Spacer,
  Text,
} from "@expo/ui/jetpack-compose";
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  openURL,
  padding,
  size,
  width,
} from "@expo/ui/jetpack-compose/modifiers";
import { requireOptionalNativeModule } from "expo";
import { createWidget, type Widget } from "expo-widgets";

import {
  DEFAULT_WIDGET_SNAPSHOT,
  SWABOGA_WIDGET_NAME,
  type SwabogaWidgetSnapshot,
} from "./swaboga-daily-widget.types";

/**
 * Android Glance layout matching `SwabogaInteractiveWidgetCard` inside Kaloop:
 * crisp SVG-derived Pagi/Siang/Malam sky backdrop, frosted glass pills, hero title,
 * translucent bottom deck, flame/drop/macro icons, translucent tracks, and `Catat +`.
 * All helpers stay inline inside `"widget"` for standalone Hermes serialization.
 */
const SwabogaAndroidWidgetLayout = (snapshot: SwabogaWidgetSnapshot) => {
  "widget";
  // Android also redraws this while the app is closed, so the day and the sky
  // come from the clock and numbers saved on an earlier day reset to zero.
  const now = new Date();
  const hour = now.getHours();
  const todayKey = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  const props: SwabogaWidgetSnapshot = {
    ...snapshot,
    dayPhase:
      hour >= 5 && hour < 11 ? "pagi" : hour >= 11 && hour < 18 ? "siang" : "malam",
    ...(snapshot.dateKey === todayKey
      ? {}
      : {
          caloriesConsumed: 0,
          remainingCalories: snapshot.targetCalories,
          excessCalories: 0,
          caloriesProgress: 0,
          calorieState: "empty",
          proteinG: 0,
          carbsG: 0,
          fatG: 0,
          waterMl: 0,
          waterProgress: 0,
        }),
  };
  const fallbackBg =
    props.dayPhase === "pagi"
      ? "#0284C7"
      : props.dayPhase === "siang"
        ? "#0369A1"
        : "#070B19";
  const skyAsset =
    props.dayPhase === "pagi"
      ? "widget_sky_pagi"
      : props.dayPhase === "siang"
        ? "widget_sky_siang"
        : "widget_sky_malam";
  const phaseLabel =
    props.dayPhase === "pagi"
      ? "Pagi"
      : props.dayPhase === "siang"
        ? "Siang"
        : "Malam";

  const statusLabel =
    props.calorieState === "empty"
      ? "Belum dicatat"
      : props.calorieState === "over"
        ? "Kalori berlebih"
        : props.calorieState === "on_target"
          ? "Tepat target"
          : "Masih kurang";
  const statusColor =
    props.calorieState === "empty"
      ? "#E2E8F0"
      : props.calorieState === "over"
        ? "#FCA5A5"
        : props.calorieState === "on_target"
          ? "#86EFAC"
          : "#FDE68A";

  const headline =
    props.calorieState === "empty"
      ? "Belum ada catatan"
      : props.calorieState === "over"
        ? `Berlebih +${props.excessCalories} kkal`
        : props.calorieState === "on_target"
          ? `Pas · Sisa ${props.remainingCalories} kkal`
          : `${props.remainingCalories} kkal tersisa`;
  const headlineColor =
    props.calorieState === "over" ? "#FECACA" : "#FFFFFF";
  const subtitle =
    props.calorieState === "empty"
      ? "Ketuk untuk mencatat makanan pertama"
      : `${props.weeklyStreak} minggu · ${props.nextReminderLabel}`;

  const cameraUrl = "kaloop://food-scanner?source=widget";
  // The empty state tells the user to tap to log, so the whole widget opens the camera.
  const widgetUrl = props.calorieState === "empty" ? cameraUrl : "kaloop://";

  return (
    <Box
      modifiers={[
        fillMaxSize(),
        cornerRadius(20),
        background(fallbackBg),
        openURL(widgetUrl),
      ]}
    >
      <Image
        source={{ uri: skyAsset }}
        contentScale="crop"
        modifiers={[fillMaxSize(), cornerRadius(20)]}
      />

      {/* Top Header over atmospheric sky */}
      <Box
        contentAlignment="topStart"
        modifiers={[fillMaxSize(), padding(14, 11, 14, 0)]}
      >
        <Column modifiers={[fillMaxWidth()]}>
          <Row verticalAlignment="center">
            <Box
              modifiers={[
                cornerRadius(14),
                background("rgba(6, 11, 24, 0.56)"),
                padding(10, 4, 10, 4),
              ]}
            >
              <Text color="#FFFFFF" style={{ fontSize: 10, fontWeight: "700" }}>
                {phaseLabel}
              </Text>
            </Box>
            <Spacer modifiers={[width(6)]} />
            <Box
              modifiers={[
                cornerRadius(14),
                background("rgba(6, 11, 24, 0.56)"),
                padding(10, 4, 10, 4),
              ]}
            >
              <Text
                color={statusColor}
                style={{ fontSize: 10, fontWeight: "700" }}
              >
                {statusLabel}
              </Text>
            </Box>
          </Row>

          <Spacer modifiers={[height(5)]} />
          <Text
            color={headlineColor}
            maxLines={1}
            style={{ fontSize: 21, fontWeight: "700" }}
          >
            {headline}
          </Text>
          <Text
            color="rgba(241, 245, 249, 0.92)"
            maxLines={1}
            style={{ fontSize: 11, fontWeight: "500" }}
          >
            {subtitle}
          </Text>
        </Column>
      </Box>

      {/* Translucent Frosted Glass Deck at Bottom */}
      <Box
        contentAlignment="bottomStart"
        modifiers={[fillMaxSize(), padding(10, 0, 10, 10)]}
      >
        <Column
          modifiers={[
            fillMaxWidth(),
            cornerRadius(15),
            background("rgba(8, 16, 30, 0.68)"),
            padding(12, 9, 12, 9),
          ]}
        >
          {/* Kalori Row + Bar */}
          <Box modifiers={[fillMaxWidth()]}>
            <Row
              modifiers={[fillMaxWidth()]}
              horizontalAlignment="start"
              verticalAlignment="center"
            >
              <Image
                source={{ uri: "widget_ic_flame" }}
                contentScale="fit"
                modifiers={[size(13, 13)]}
              />
              <Text
                color="#F87171"
                modifiers={[padding(5, 0, 0, 0)]}
                style={{ fontSize: 11, fontWeight: "700" }}
              >
                Kalori
              </Text>
            </Row>
            <Row
              modifiers={[fillMaxWidth()]}
              horizontalAlignment="end"
              verticalAlignment="center"
            >
              <Text
                color="#F8FAFC"
                style={{ fontSize: 11, fontWeight: "700" }}
              >
                {`${props.caloriesConsumed} / ${props.targetCalories} kkal`}
              </Text>
            </Row>
          </Box>
          <Spacer modifiers={[height(3)]} />
          <LinearProgressIndicator
            progress={props.caloriesProgress}
            color="#EF4444"
            trackColor="rgba(255, 255, 255, 0.22)"
            modifiers={[fillMaxWidth(), height(6), cornerRadius(4)]}
          />

          <Spacer modifiers={[height(6)]} />

          {/* Hidrasi Row + Bar */}
          <Box modifiers={[fillMaxWidth()]}>
            <Row
              modifiers={[fillMaxWidth()]}
              horizontalAlignment="start"
              verticalAlignment="center"
            >
              <Image
                source={{ uri: "widget_ic_drop" }}
                contentScale="fit"
                modifiers={[size(13, 13)]}
              />
              <Text
                color="#38BDF8"
                modifiers={[padding(5, 0, 0, 0)]}
                style={{ fontSize: 11, fontWeight: "700" }}
              >
                Hidrasi
              </Text>
            </Row>
            <Row
              modifiers={[fillMaxWidth()]}
              horizontalAlignment="end"
              verticalAlignment="center"
            >
              <Text
                color="#F8FAFC"
                style={{ fontSize: 11, fontWeight: "700" }}
              >
                {`${props.waterMl} / ${props.targetWaterMl} ml`}
              </Text>
            </Row>
          </Box>
          <Spacer modifiers={[height(3)]} />
          <LinearProgressIndicator
            progress={props.waterProgress}
            color="#38BDF8"
            trackColor="rgba(255, 255, 255, 0.22)"
            modifiers={[fillMaxWidth(), height(6), cornerRadius(4)]}
          />

          <Spacer modifiers={[height(6)]} />

          {/* Footer with Iconized Macros (CompactMacroIcons parity) */}
          {/* Keep each Row to 3 children max so Jetpack Glance RemoteViews never clips >10 items. */}
          <Box modifiers={[fillMaxWidth()]}>
            <Row
              modifiers={[fillMaxWidth()]}
              horizontalAlignment="start"
              verticalAlignment="center"
            >
              <Row verticalAlignment="center" modifiers={[padding(0, 0, 9, 0)]}>
                <Image
                  source={{ uri: "widget_ic_protein" }}
                  contentScale="fit"
                  modifiers={[size(11, 11)]}
                />
                <Text
                  color="#38BDF8"
                  modifiers={[padding(4, 0, 2, 0)]}
                  style={{ fontSize: 11, fontWeight: "700" }}
                >
                  {`${props.proteinG}g`}
                </Text>
                <Text
                  color="rgba(241, 245, 249, 0.80)"
                  style={{ fontSize: 10 }}
                >
                  P
                </Text>
              </Row>

              <Row verticalAlignment="center" modifiers={[padding(0, 0, 9, 0)]}>
                <Image
                  source={{ uri: "widget_ic_carbs" }}
                  contentScale="fit"
                  modifiers={[size(11, 11)]}
                />
                <Text
                  color="#FBBF24"
                  modifiers={[padding(4, 0, 2, 0)]}
                  style={{ fontSize: 11, fontWeight: "700" }}
                >
                  {`${props.carbsG}g`}
                </Text>
                <Text
                  color="rgba(241, 245, 249, 0.80)"
                  style={{ fontSize: 10 }}
                >
                  K
                </Text>
              </Row>

              <Row verticalAlignment="center">
                <Image
                  source={{ uri: "widget_ic_fat" }}
                  contentScale="fit"
                  modifiers={[size(11, 11)]}
                />
                <Text
                  color="#FCA5A5"
                  modifiers={[padding(4, 0, 2, 0)]}
                  style={{ fontSize: 11, fontWeight: "700" }}
                >
                  {`${props.fatG}g`}
                </Text>
                <Text
                  color="rgba(241, 245, 249, 0.80)"
                  style={{ fontSize: 10 }}
                >
                  L
                </Text>
              </Row>
            </Row>
          </Box>
        </Column>
      </Box>

      {/* Catat + sits above the deck so its tap area can be larger than the text. */}
      <Box contentAlignment="bottomEnd" modifiers={[fillMaxSize()]}>
        <Box
          contentAlignment="bottomEnd"
          modifiers={[
            size(112, 52),
            padding(0, 0, 22, 19),
            openURL(cameraUrl),
          ]}
        >
          <Text color="#86EFAC" style={{ fontSize: 11, fontWeight: "700" }}>
            Catat +
          </Text>
        </Box>
      </Box>
    </Box>
  );
};

const isExpoWidgetsAvailable =
  typeof requireOptionalNativeModule === "function"
    ? Boolean(requireOptionalNativeModule("ExpoWidgets"))
    : true;

const widgetInstance: Widget<SwabogaWidgetSnapshot> | null = isExpoWidgetsAvailable
  ? createWidget(
      SWABOGA_WIDGET_NAME,
      SwabogaAndroidWidgetLayout,
      DEFAULT_WIDGET_SNAPSHOT
    )
  : null;

export function isNativeWidgetSupported(): boolean {
  return Boolean(
    typeof requireOptionalNativeModule === "function" &&
      requireOptionalNativeModule("ExpoWidgets")
  );
}

export function syncSwabogaWidgetSnapshot(
  snapshot: SwabogaWidgetSnapshot
): boolean {
  if (!widgetInstance) return false;
  widgetInstance.updateSnapshot(snapshot);
  return true;
}
