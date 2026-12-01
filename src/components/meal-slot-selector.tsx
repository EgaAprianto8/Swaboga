import { Pressable, StyleSheet, View } from "react-native";

import { FrostedSurface } from "@/components/frosted-surface";
import { PlatformIcon } from "@/components/platform-icon";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import type { MealType } from "@/types/nutrition";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { getMealVisual } from "@/utils/meal-theme";
import { stepMealType } from "@/utils/my-foods";

interface MealSlotSelectorProps {
  value: MealType;
  onChange: (next: MealType) => void;
  compact?: boolean;
  frosted?: boolean;
}

/**
 * Single-row left-right stepper for switching between Sarapan, Makan Siang,
 * Makan Malam, and Camilan cleanly, supporting optional frosted glass blur.
 */
export function MealSlotSelector({
  value,
  onChange,
  compact = false,
  frosted = false,
}: MealSlotSelectorProps) {
  const { mode, palette } = useAppTheme();
  const visual = getMealVisual(value, frosted ? "dark" : mode);
  const labelColor = frosted ? "#FFFFFF" : visual.accent;
  const arrowBg = frosted ? "rgba(255, 255, 255, 0.14)" : palette.surface;
  const arrowBorder = frosted ? "rgba(255, 255, 255, 0.22)" : palette.border;
  const arrowIconColor = frosted ? "#FFFFFF" : palette.text;

  const handleStep = (direction: -1 | 1) => {
    triggerSelectionHaptic();
    onChange(stepMealType(value, direction));
  };

  const innerContent = (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Waktu makan sebelumnya"
        hitSlop={6}
        onPress={() => handleStep(-1)}
        style={({ pressed }) => [
          styles.arrowBtn,
          compact && styles.arrowBtnCompact,
          {
            backgroundColor: arrowBg,
            borderColor: arrowBorder,
          },
          pressed && styles.pressed,
        ]}
      >
        <PlatformIcon
          sf="chevron.left"
          material="chevron-left"
          size={18}
          color={arrowIconColor}
        />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Waktu makan: ${visual.label}. Ketuk untuk ganti`}
        onPress={() => handleStep(1)}
        style={({ pressed }) => [styles.centerPill, pressed && styles.pressed]}
      >
        <View style={styles.iconDot}>
          <PlatformIcon
            sf={visual.sf}
            material={visual.material}
            size={16}
            color={frosted ? "#FDBA74" : visual.accent}
          />
        </View>
        <ThemedText
          variant="subhead"
          numberOfLines={1}
          style={{
            color: labelColor,
            fontWeight: "700",
          }}
        >
          {visual.label}
        </ThemedText>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Waktu makan berikutnya"
        hitSlop={6}
        onPress={() => handleStep(1)}
        style={({ pressed }) => [
          styles.arrowBtn,
          compact && styles.arrowBtnCompact,
          {
            backgroundColor: arrowBg,
            borderColor: arrowBorder,
          },
          pressed && styles.pressed,
        ]}
      >
        <PlatformIcon
          sf="chevron.right"
          material="chevron-right"
          size={18}
          color={arrowIconColor}
        />
      </Pressable>
    </>
  );

  if (frosted) {
    return (
      <FrostedSurface
        style={[styles.stepperBar, compact && styles.stepperBarCompact]}
      >
        {innerContent}
      </FrostedSurface>
    );
  }

  return (
    <View
      style={[
        styles.stepperBar,
        compact && styles.stepperBarCompact,
        {
          backgroundColor: palette.surfaceElevated,
          borderColor: palette.border,
        },
      ]}
    >
      {innerContent}
    </View>
  );
}

const styles = StyleSheet.create({
  stepperBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 4,
    borderRadius: radius.full,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.xs,
  },
  stepperBarCompact: {
    padding: 3,
  },
  arrowBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowBtnCompact: {
    width: 34,
    height: 34,
  },
  centerPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs + 2,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  iconDot: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.75,
  },
});
