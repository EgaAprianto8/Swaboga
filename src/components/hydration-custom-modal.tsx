import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Button } from "@/components/button";
import {
  ErrorNote,
  IconButton,
  LabeledControl,
  Segmented,
} from "@/components/controls";
import { Sheet } from "@/components/sheet";
import { ThemedInput } from "@/components/themed-input";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius } from "@/theme";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { formatNumber } from "@/utils/number";

type HydrationInputMode = "add" | "set";

const GLASS = "M1 2H19L16.5 38H3.5Z";
const BOTTLE =
  "M7 0H13V8C18 11 19 14 19 19V36C19 39 17 40 15 40H5C3 40 1 39 1 36V19C1 14 2 11 7 8Z";
const CONTAINERS = [
  { label: "Gelas", ml: 250, path: GLASS, width: 24, height: 34 },
  { label: "Botol kecil", ml: 330, path: BOTTLE, width: 20, height: 44 },
  { label: "Sedang", ml: 600, path: BOTTLE, width: 24, height: 54 },
  { label: "Besar", ml: 1500, path: BOTTLE, width: 30, height: 64 },
] as const;
const COUNTS = [1, 2, 3, 4].map((n) => ({ value: n, label: String(n) }));
const MAX_ML = 15000;
const STEP_ML = 50;

interface HydrationCustomModalProps {
  visible: boolean;
  currentMl: number;
  targetMl: number;
  onClose: () => void;
  onApplyDelta: (deltaMl: number) => void;
}

/** Adds an exact volume to the day's water, or sets the day's total. */
export function HydrationCustomModal(props: HydrationCustomModalProps) {
  return (
    <Sheet visible={props.visible} title="Air minum" onClose={props.onClose}>
      {props.visible ? <HydrationForm {...props} /> : null}
    </Sheet>
  );
}

function HydrationForm({
  currentMl,
  targetMl,
  onApplyDelta,
}: HydrationCustomModalProps) {
  const { palette } = useAppTheme();
  const [mode, setMode] = useState<HydrationInputMode>("add");
  const [containerMl, setContainerMl] = useState<number>(600);
  const [count, setCount] = useState(1);
  const [amountText, setAmountText] = useState("600");
  const [errorText, setErrorText] = useState<string | null>(null);

  const amount = Number(amountText || "0");
  const setAmount = (ml: number) => {
    setErrorText(null);
    setAmountText(String(Math.min(MAX_ML, Math.max(0, ml))));
  };
  const matchesContainer = amount === containerMl * count;

  const handleSubmit = () => {
    if (amountText === "" || amount > MAX_ML) {
      setErrorText("Isi jumlah air antara 0 dan 15.000 ml.");
      return;
    }
    if (mode === "add" && amount === 0) {
      setErrorText("Tambahan air minimal 1 ml.");
      return;
    }
    onApplyDelta(mode === "add" ? amount : amount - currentMl);
  };

  return (
    <>
      <ThemedText variant="subhead" style={styles.today}>
        Hari ini {formatNumber(currentMl)} ml dari {formatNumber(targetMl)} ml
      </ThemedText>
      <Segmented
        options={[
          { value: "add", label: "Tambah" },
          { value: "set", label: "Atur total" },
        ]}
        value={mode}
        onChange={(next: HydrationInputMode) => {
          setMode(next);
          setAmount(next === "set" ? currentMl : containerMl * count);
        }}
      />
      <View style={[styles.amount, { backgroundColor: palette.waterCard }]}>
        <IconButton
          icon="minus"
          label={`Kurangi ${STEP_ML} ml`}
          size={52}
          iconSize={24}
          disabled={amount <= 0}
          onPress={() => setAmount(amount - STEP_ML)}
        />
        <View style={styles.amountValue}>
          <ThemedInput
            accessibilityLabel="Jumlah air dalam ml"
            keyboardType="number-pad"
            maxLength={5}
            selectTextOnFocus
            value={amountText}
            onChangeText={(text) => {
              setErrorText(null);
              setAmountText(text.replace(/\D/g, "").replace(/^0+(?=\d)/, ""));
            }}
            onSubmitEditing={handleSubmit}
            style={[
              styles.amountInput,
              { width: Math.max(1, amountText.length) * 27 + 6 },
            ]}
          />
          <ThemedText>ml</ThemedText>
        </View>
        <IconButton
          icon="plus"
          label={`Tambah ${STEP_ML} ml`}
          size={52}
          iconSize={24}
          onPress={() => setAmount(amount + STEP_ML)}
        />
      </View>
      <LabeledControl label="Wadah">
        <View style={styles.containers}>
          {CONTAINERS.map((item) => {
            const active = matchesContainer && item.ml === containerMl;
            const color = active ? palette.onTint : palette.text;
            return (
              <Pressable
                key={item.ml}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${item.label}, ${item.ml} ml`}
                onPress={() => {
                  triggerSelectionHaptic();
                  setContainerMl(item.ml);
                  setAmount(item.ml * count);
                }}
                style={[
                  styles.container,
                  {
                    backgroundColor: active ? palette.accent : palette.surface,
                  },
                ]}
              >
                <Svg
                  width={item.width}
                  height={item.height}
                  viewBox="0 0 20 40"
                  preserveAspectRatio="none"
                >
                  <Path d={item.path} fill={palette.waterFill} />
                </Svg>
                <ThemedText
                  numberOfLines={1}
                  style={[styles.containerText, { color, fontWeight: "700" }]}
                >
                  {item.label}
                </ThemedText>
                <ThemedText style={[styles.containerText, { color }]}>
                  {item.ml} ml
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </LabeledControl>
      <LabeledControl label="Jumlah wadah">
        <Segmented
          options={COUNTS}
          value={matchesContainer ? count : null}
          onChange={(next) => {
            setCount(next);
            setAmount(containerMl * next);
          }}
        />
      </LabeledControl>
      {errorText ? <ErrorNote message={errorText} /> : null}
      <Button
        title={
          mode === "add"
            ? `Tambahkan ${formatNumber(amount)} ml`
            : `Jadikan total ${formatNumber(amount)} ml`
        }
        onPress={handleSubmit}
      />
    </>
  );
}

const styles = StyleSheet.create({
  today: {
    marginTop: -10,
  },
  amount: {
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  amountValue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  amountInput: {
    minHeight: 60,
    fontSize: 42,
    fontWeight: "800",
    letterSpacing: -1.5,
    textAlign: "center",
  },
  containers: {
    flexDirection: "row",
    gap: 8,
  },
  container: {
    flex: 1,
    minHeight: 124,
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderRadius: 20,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 3,
  },
  containerText: {
    fontSize: 12,
    lineHeight: 16,
  },
});
