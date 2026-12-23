import { StyleSheet, type TextInputProps } from "react-native";

import { ThemedInput } from "@/components/themed-input";
import { CAMERA, radius } from "@/theme";

/** Pill-shaped input on the dark camera panel. */
export function CameraInput(props: TextInputProps) {
  return (
    <ThemedInput
      placeholderTextColor={CAMERA.muted}
      selectionColor={CAMERA.highlight}
      {...props}
      style={styles.input}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    height: 50,
    paddingHorizontal: 18,
    borderWidth: 1.5,
    borderColor: CAMERA.border,
    borderRadius: radius.full,
    color: CAMERA.text,
    fontSize: 15,
    fontWeight: "500",
  },
});
