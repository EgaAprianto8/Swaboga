import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import { ErrorNote } from "@/components/controls";
import { Field } from "@/components/themed-input";
import type { BarcodeProduct } from "@/types/nutrition";
import {
  type BarcodeProductDraft,
  buildProductFromDraft,
} from "@/utils/barcode-product";
import { formatDecimal } from "@/utils/number";

interface BarcodeProductFormProps {
  barcode: string;
  product: BarcodeProduct | null;
  initialName: string | null;
  saving: boolean;
  cancelTitle: string;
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
    product.macrosComplete || value > 0 ? formatDecimal(value) : "";
  return {
    name: product.name,
    portionLabel: product.portionLabel,
    calories: formatDecimal(product.calories),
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
  cancelTitle,
  onCancel,
  onSubmit,
}: BarcodeProductFormProps) {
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

  const renderField = (
    key: keyof BarcodeProductDraft,
    label: string,
    placeholder: string,
    unit?: string
  ) => (
    <Field
      label={label}
      unit={unit}
      value={draft[key]}
      onChangeText={setField(key)}
      placeholder={placeholder}
      keyboardType={unit ? "decimal-pad" : "default"}
    />
  );

  return (
    <View style={styles.form}>
      <View style={styles.row}>
        {renderField("name", "Nama produk", "Biskuit gandum")}
      </View>
      <View style={styles.row}>
        {renderField("portionLabel", "Takaran saji", "30 g")}
        {renderField("calories", "Kalori", "140", "kkal")}
      </View>
      <View style={styles.row}>
        {renderField("proteinG", "Protein", "2", "g")}
        {renderField("carbsG", "Karbo", "20", "g")}
        {renderField("fatG", "Lemak", "6", "g")}
      </View>
      {errorText ? <ErrorNote message={errorText} /> : null}
      <View style={styles.actions}>
        <Button title="Simpan produk" loading={saving} onPress={handleSubmit} />
        <Button
          title={cancelTitle}
          variant="secondary"
          disabled={saving}
          onPress={onCancel}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 14,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  actions: {
    marginTop: 8,
    gap: 6,
  },
});
