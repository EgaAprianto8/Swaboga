import type { Ref } from "react";
import {
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  type TextStyle,
  type StyleProp,
  View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { fontFamilyForWeight, radius } from "@/theme";

/** Text input in the app font, without a frame of its own. */
export function ThemedInput({
  style,
  ref,
  ...props
}: TextInputProps & { ref?: Ref<TextInputInstance> }) {
  const { palette } = useAppTheme();
  const { fontWeight, ...flat } = {
    fontSize: 16,
    fontWeight: "600",
    color: palette.text,
    ...StyleSheet.flatten(style),
  } as TextStyle;
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={palette.textSubtle}
      selectionColor={palette.accent}
      {...props}
      style={[styles.input, flat, { fontFamily: fontFamilyForWeight(fontWeight) }]}
    />
  );
}

interface FieldProps extends TextInputProps {
  label?: string;
  unit?: string;
  containerStyle?: StyleProp<TextStyle>;
}

/** Labelled input used by every form. */
export function Field({
  label,
  unit,
  containerStyle,
  style,
  ...props
}: FieldProps) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.field, containerStyle]}>
      {label ? <ThemedText variant="caption">{label}</ThemedText> : null}
      <View
        style={[
          styles.box,
          { backgroundColor: palette.surface, borderColor: palette.inputBorder },
        ]}
      >
        <ThemedInput
          accessibilityLabel={label}
          {...props}
          style={[styles.boxInput, style]}
        />
        {unit ? <ThemedText variant="subhead">{unit}</ThemedText> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    padding: 0,
    includeFontPadding: false,
    fontVariant: ["tabular-nums"],
  },
  field: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  box: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  boxInput: {
    flex: 1,
    minWidth: 0,
    alignSelf: "stretch",
  },
});
