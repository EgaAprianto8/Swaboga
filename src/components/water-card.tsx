import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { IconButton, TextLink } from "@/components/controls";
import { HydrationCustomModal } from "@/components/hydration-custom-modal";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { formatNumber } from "@/utils/number";

const GLASS_ML = 250;
const MAX_GLASSES = 12;

export function WaterCard({ targetMl }: { targetMl: number }) {
  const { palette } = useAppTheme();
  const { waterMl, adjustWater } = useSwaboga();
  const [sheetOpen, setSheetOpen] = useState(false);
  const glasses = Math.min(
    MAX_GLASSES,
    Math.max(1, Math.round(targetMl / GLASS_ML))
  );
  const mlPerGlass = targetMl / glasses;

  return (
    <View style={[styles.card, { backgroundColor: palette.waterCard }]}>
      <View style={styles.row}>
        <View style={styles.main}>
          <ThemedText variant="subhead" style={{ color: palette.text }}>
            <ThemedText variant="subhead" style={{ color: palette.text, fontWeight: "700" }}>
              {formatNumber(waterMl)} ml
            </ThemedText>{" "}
            dari {formatNumber(targetMl)} ml
          </ThemedText>
          <View style={styles.glasses}>
            {Array.from({ length: glasses }, (_, index) => (
              <Svg key={index} width={17} height={21} viewBox="0 0 17 21">
                <Path
                  d="M1.5 1.5h14l-1.8 17a1.5 1.5 0 0 1-1.5 1.3H4.8a1.5 1.5 0 0 1-1.5-1.3z"
                  fill={
                    waterMl >= Math.floor((index + 1) * mlPerGlass)
                      ? palette.waterFill
                      : "none"
                  }
                  stroke={palette.water}
                  strokeWidth={1.5}
                />
              </Svg>
            ))}
          </View>
        </View>
        <IconButton
          icon="minus"
          label={`Kurangi ${GLASS_ML} ml`}
          iconSize={20}
          disabled={waterMl <= 0}
          onPress={() => void adjustWater(-GLASS_ML)}
        />
        <IconButton
          icon="plus"
          label={`Tambah ${GLASS_ML} ml`}
          size={48}
          color={palette.onTint}
          background={palette.accent}
          onPress={() => void adjustWater(GLASS_ML)}
        />
      </View>
      <View style={styles.links}>
        <TextLink
          title="+600 ml"
          color={palette.text}
          onPress={() => void adjustWater(600)}
        />
        <TextLink
          title="Ukuran lain"
          color={palette.text}
          onPress={() => setSheetOpen(true)}
        />
      </View>

      <HydrationCustomModal
        visible={sheetOpen}
        currentMl={waterMl}
        targetMl={targetMl}
        onClose={() => setSheetOpen(false)}
        onApplyDelta={(deltaMl) => {
          setSheetOpen(false);
          void adjustWater(deltaMl);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingTop: 12,
    paddingBottom: 4,
    paddingLeft: 16,
    paddingRight: 8,
    borderRadius: 20,
    borderCurve: "continuous",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  main: {
    flex: 1,
    gap: 8,
  },
  glasses: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  links: {
    flexDirection: "row",
    gap: 20,
  },
});
