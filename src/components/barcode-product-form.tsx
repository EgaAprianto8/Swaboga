import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";

import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { radius, spacing } from "@/theme";
import type { BarcodeProduct } from "@/types/nutrition";
import {
  type BarcodeProductDraft,
  buildProductFromDraft,
} from "@/utils/barcode-product";

interface BarcodeProductFormProps {
  barcode: string;
  product: BarcodeProduct | null;
  initialName: string | null;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (product: BarcodeProduct) => void;
}

function createDraft(
  product: BarcodeProduct | null,
  initialName: string | null
): BarcodeProductDraft {
  if (!product) {
    return {
      name: initialName ?? "",
      portionLabel: "",
      calories: "",
      proteinG: "",
      carbsG: "",
      fatG: "",
    };
  }
  // An unknown macro reads as 0 on the product, so leave it for the user to fill.
  const macro = (value: number) =>
    product.macrosComplete || value > 0 ? String(value) : "";
  return {
    name: product.name,
    portionLabel: product.portionLabel,
    calories: String(product.calories),
    proteinG: macro(product.proteinG),
    carbsG: macro(product.carbsG),
    fatG: macro(product.fatG),
  };
}

/** Nutrition label entry for a barcode, saved on the device for later scans. */
export function BarcodeProductForm({
  barcode,
  product,
  initialName,
  saving,
  onCancel,
  onSubmit,
}: BarcodeProductFormProps) {
  const { palette } = useAppTheme();
  const [draft, setDraft] = useState(() => createDraft(product, initialName));
  const [errorText, setErrorText] = useState<string | null>(null);

  const setField = (key: keyof BarcodeProductDraft) => (value: string) => {
    setErrorText(null);
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = () => {
    const result = buildProductFromDraft(barcode, draft);
    if (!result.ok) {
      setErrorText(result.message);
      return;
    }
    onSubmit(result.product);
  };

  const inputStyle = [
    styles.input,
    {
      backgroundColor: palette.surfaceElevated,
      borderColor: palette.border,
      color: palette.text,
    },
  ];

  const renderField = (
    key: keyof BarcodeProductDraft,
    label: string,
    options: { placeholder?: string; numeric?: boolean } = {}
  ) => (
    <View style={[styles.field, styles.flexOne]}>
      <ThemedText variant="caption">{label}</ThemedText>
      <TextInput
        accessibilityLabel={label}
        value={draft[key]}
        onChangeText={setField(key)}
        placeholder={options.placeholder}
        placeholderTextColor={palette.textSubtle}
        keyboardType={options.numeric ? "decimal-pad" : "default"}
        style={inputStyle}
      />
    </View>
  );

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}
    >
      <ThemedText variant="headline">Data Gizi per Sajian</ThemedText>
      <View style={styles.row}>{renderField("name", "Nama produk")}</View>
      <View style={styles.row}>
        {renderField("portionLabel", "Takaran saji", { placeholder: "30 g" })}
        {renderField("calories", "Kalori (kkal)", { numeric: true })}
      </View>
      <View style={styles.row}>
        {renderField("proteinG", "Protein (g)", { numeric: true })}
        {renderField("carbsG", "Karbo (g)", { numeric: true })}
        {renderField("fatG", "Lemak (g)", { numeric: true })}
      </View>

      {errorText ? (
        <ThemedText variant="caption" style={{ color: palette.danger }}>
          {errorText}
        </ThemedText>
      ) : null}

      <View style={styles.row}>
        <Button
          title="Batal"
          variant="secondary"
          disabled={saving}
          onPress={onCancel}
        />
        <Button
          title="Simpan Produk"
          loading={saving}
          onPress={handleSubmit}
          style={styles.flexOne}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm + 2,
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  field: {
    gap: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.sm,
    borderCurve: "continuous",
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 10,
    minHeight: 42,
    fontSize: 15,
    includeFontPadding: false,
  },
});
