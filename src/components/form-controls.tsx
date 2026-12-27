import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";

import { IconButton, MacroLegend } from "@/components/controls";
import { Icon, type IconName } from "@/components/icon";
import { ThemedInput } from "@/components/themed-input";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { ON_HEAD, radius } from "@/theme";
import type { CalorieTargetBreakdown } from "@/types/nutrition";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { formatDecimal, formatNumber, parseDecimalInput } from "@/utils/number";

/** Vertical list with one choice, each with an optional line of explanation. */
export function ChoiceList<T extends string>({
  options,
  value,
  onChange,
  minHeight = 62,
}: {
  options: readonly { value: T; label: string; description?: string }[];
  value: T;
  onChange: (next: T) => void;
  minHeight?: number;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.choices}>
      {options.map((option) => {
        const active = option.value === value;
        const color = active ? palette.onTint : palette.text;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => {
              triggerSelectionHaptic();
              onChange(option.value);
            }}
            style={({ pressed }) => [
              styles.choice,
              {
                minHeight,
                backgroundColor: active ? palette.accent : palette.surface,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <ThemedText variant="headline" style={{ color }}>
              {option.label}
            </ThemedText>
            {option.description ? (
              <ThemedText
                variant="caption"
                style={{ color: active ? color : palette.textMuted }}
              >
                {option.description}
              </ThemedText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Number that can be typed, or changed one step at a time. */
export function StepperRow({
  label,
  unit,
  value,
  onChangeText,
  step,
  min,
  max,
  startAt,
}: {
  label: string;
  unit: string;
  value: string;
  onChangeText: (text: string) => void;
  step: number;
  min: number;
  max: number;
  /** First value a step button gives while the field is empty. */
  startAt: number;
}) {
  const { palette } = useAppTheme();
  const change = (direction: 1 | -1) => {
    const current = parseDecimalInput(value);
    const next = Number.isFinite(current)
      ? Math.min(max, Math.max(min, current + direction * step))
      : startAt;
    onChangeText(formatDecimal(next));
  };
  return (
    <View style={[styles.stepper, { borderBottomColor: palette.separator }]}>
      <ThemedText style={styles.flexOne}>{label}</ThemedText>
      <IconButton
        icon="minus"
        label={`Kurangi ${label}`}
        iconSize={20}
        color={palette.accentText}
        onPress={() => change(-1)}
      />
      <View style={styles.stepperValue}>
        <ThemedInput
          accessibilityLabel={label}
          keyboardType="decimal-pad"
          maxLength={5}
          selectTextOnFocus
          placeholder="–"
          value={value}
          onChangeText={onChangeText}
          style={styles.stepperInput}
        />
        <ThemedText variant="subhead">{unit}</ThemedText>
      </View>
      <IconButton
        icon="plus"
        label={`Tambah ${label}`}
        iconSize={20}
        color={palette.accentText}
        onPress={() => change(1)}
      />
    </View>
  );
}

/** Daily target worked out from the body data on the same screen. */
export function TargetCard({ targets }: { targets: CalorieTargetBreakdown }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.target, { backgroundColor: palette.head }]}>
      <ThemedText variant="subhead" style={{ color: ON_HEAD.muted }}>
        Target harian
      </ThemedText>
      <View style={styles.targetValue}>
        <ThemedText style={styles.targetNumber}>
          {formatNumber(targets.dailyCalories)}
        </ThemedText>
        <ThemedText style={{ color: ON_HEAD.text }}>kkal</ThemedText>
      </View>
      <MacroLegend
        proteinG={targets.targetProteinG}
        carbsG={targets.targetCarbsG}
        fatG={targets.targetFatG}
      />
    </View>
  );
}

export function MenuRow({
  icon,
  title,
  status,
  onPress,
}: {
  icon: IconName;
  title: string;
  status: string;
  onPress: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        triggerSelectionHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.menuRow,
        { borderTopColor: palette.separator, opacity: pressed ? 0.65 : 1 },
      ]}
    >
      <View
        style={[styles.menuIcon, { backgroundColor: palette.surfaceElevated }]}
      >
        <Icon name={icon} size={20} color={palette.accentText} />
      </View>
      <View style={styles.flexOne}>
        <ThemedText style={{ fontWeight: "700" }}>{title}</ThemedText>
        <ThemedText variant="caption">{status}</ThemedText>
      </View>
      <Icon name="right" size={20} color={palette.textMuted} />
    </Pressable>
  );
}

export function ToggleSwitch({
  label,
  value,
  disabled = false,
  onChange,
}: {
  label: string;
  value: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  const { isDark, palette } = useAppTheme();
  return (
    <Switch
      accessibilityLabel={label}
      disabled={disabled}
      value={value}
      onValueChange={onChange}
      trackColor={{ false: palette.logged, true: palette.accent }}
      thumbColor={isDark && value ? palette.onTint : "#FFFFFF"}
    />
  );
}

/** Highlighted block, yellow unless the caller sets another colour. */
export function Panel({
  children,
  color,
}: {
  children: ReactNode;
  color?: string;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.panel, { backgroundColor: color ?? palette.panel }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  choices: {
    gap: 8,
  },
  choice: {
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderCurve: "continuous",
    justifyContent: "center",
    gap: 1,
  },
  stepper: {
    minHeight: 60,
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  stepperValue: {
    width: 98,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  stepperInput: {
    minWidth: 40,
    maxWidth: 66,
    minHeight: 44,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  target: {
    padding: 18,
    borderRadius: radius.lg,
    borderCurve: "continuous",
  },
  targetValue: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginBottom: 10,
  },
  targetNumber: {
    color: ON_HEAD.text,
    fontSize: 40,
    lineHeight: 50,
    fontWeight: "800",
    letterSpacing: -1.5,
  },
  menuRow: {
    minHeight: 66,
    borderTopWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  panel: {
    padding: 16,
    borderRadius: radius.lg,
    borderCurve: "continuous",
  },
});
