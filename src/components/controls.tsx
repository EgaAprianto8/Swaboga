import type { ReactNode } from "react";
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";

import { Icon, type IconName } from "@/components/icon";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { ON_HEAD, radius } from "@/theme";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { formatNumber } from "@/utils/number";

/** Icon button with a 44 px touch area. */
export function IconButton({
  icon,
  label,
  onPress,
  color,
  background,
  size = 44,
  iconSize = 22,
  disabled = false,
  style,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  background?: string;
  size?: number;
  iconSize?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        triggerSelectionHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.iconBtn,
        { width: size, height: size, backgroundColor: background },
        { opacity: disabled ? 0.35 : pressed ? 0.6 : 1 },
        style,
      ]}
    >
      <Icon name={icon} size={iconSize} color={color} />
    </Pressable>
  );
}

/** Plain text action, such as "Buka jurnal". */
export function TextLink({
  title,
  onPress,
  icon,
  trailingIcon,
  color,
  disabled = false,
  accessibilityLabel,
  style,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  trailingIcon?: IconName;
  color?: string;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useAppTheme();
  const tint = color ?? palette.accentText;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      disabled={disabled}
      onPress={() => {
        triggerSelectionHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.link,
        { opacity: disabled ? 0.45 : pressed ? 0.6 : 1 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={19} color={tint} /> : null}
      <ThemedText variant="subhead" style={{ color: tint, fontWeight: "700" }}>
        {title}
      </ThemedText>
      {trailingIcon ? <Icon name={trailingIcon} size={18} color={tint} /> : null}
    </Pressable>
  );
}

export interface SegmentOption<T> {
  value: T;
  label: string;
}

/** Row of pills with one choice, or none when the value matches no option. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  style,
}: {
  options: readonly SegmentOption<T>[];
  value: T | null;
  onChange: (next: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.segments, style]}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => {
              triggerSelectionHaptic();
              onChange(option.value);
            }}
            style={({ pressed }) => [
              styles.segment,
              {
                backgroundColor: active
                  ? palette.accent
                  : palette.surfaceElevated,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <ThemedText
              variant="subhead"
              numberOfLines={1}
              style={{
                color: active ? palette.onTint : palette.text,
                fontWeight: "700",
              }}
            >
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const PORTION_FACTORS: readonly SegmentOption<number>[] = [
  { value: 0.5, label: "½" },
  { value: 1, label: "1" },
  { value: 1.5, label: "1½" },
  { value: 2, label: "2" },
];

export function PortionFactorSelector({
  value,
  onChange,
  style,
}: {
  value: number | null;
  onChange: (next: number) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Segmented
      options={PORTION_FACTORS}
      value={value}
      onChange={onChange}
      style={style}
    />
  );
}

/** Two text tabs beside a section title, such as "Sering" and "Terbaru". */
export function TextTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.textTabs}>
      {options.map((option) => (
        <Pressable
          key={option.value}
          accessibilityRole="button"
          accessibilityState={{ selected: option.value === value }}
          onPress={() => {
            triggerSelectionHaptic();
            onChange(option.value);
          }}
          style={styles.link}
        >
          <ThemedText
            variant="subhead"
            style={{
              fontWeight: "700",
              color:
                option.value === value ? palette.accentText : palette.textMuted,
            }}
          >
            {option.label}
          </ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

export function SectionTitle({
  title,
  right,
}: {
  title: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.sectionTitle}>
      <ThemedText variant="section" accessibilityRole="header">
        {title}
      </ThemedText>
      {right}
    </View>
  );
}

export function LabeledControl({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.labeled}>
      <ThemedText variant="caption">{label}</ThemedText>
      {children}
    </View>
  );
}

export function ErrorNote({ message }: { message: string }) {
  const { palette } = useAppTheme();
  return (
    <View
      accessibilityRole="alert"
      style={[styles.error, { backgroundColor: palette.dangerSoft }]}
    >
      <ThemedText variant="subhead" style={{ color: palette.danger }}>
        {message}
      </ThemedText>
    </View>
  );
}

/** Protein, karbo, and lemak with the colour each one has in the ring. */
export function MacroLegend({
  proteinG,
  carbsG,
  fatG,
}: {
  proteinG: number;
  carbsG: number;
  fatG: number;
}) {
  const rows = [
    { label: "Protein", value: proteinG, color: ON_HEAD.protein },
    { label: "Karbo", value: carbsG, color: ON_HEAD.carbs },
    { label: "Lemak", value: fatG, color: ON_HEAD.fat },
  ];
  return (
    <View style={styles.legend}>
      {rows.map((row) => (
        <View key={row.label} style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: row.color }]} />
          <ThemedText variant="caption" style={{ color: ON_HEAD.text }}>
            {row.label}{" "}
            <ThemedText
              variant="caption"
              style={{ color: ON_HEAD.text, fontWeight: "700" }}
            >
              {formatNumber(Math.round(row.value))} g
            </ThemedText>
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  iconBtn: {
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  link: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  segments: {
    flexDirection: "row",
    gap: 6,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 6,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  textTabs: {
    flexDirection: "row",
    gap: 16,
  },
  sectionTitle: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  labeled: {
    gap: 6,
  },
  error: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderCurve: "continuous",
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: 10,
    rowGap: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  swatch: {
    width: 11,
    height: 11,
    borderRadius: 4,
  },
});
