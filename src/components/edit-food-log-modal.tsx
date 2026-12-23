import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import {
  ErrorNote,
  LabeledControl,
  PortionFactorSelector,
} from "@/components/controls";
import { FoodArt } from "@/components/food-art";
import { MealSlotSelector } from "@/components/meal-slot-selector";
import { Sheet } from "@/components/sheet";
import { Field } from "@/components/themed-input";
import type { FoodLog, FoodLogUpdateInput } from "@/types/nutrition";
import { formatDecimal, parseDecimalInput } from "@/utils/number";

interface EditFoodLogModalProps {
  item: FoodLog | null;
  saving?: boolean;
  onCancel: () => void;
  onDelete: (item: FoodLog) => void;
  onSave: (id: number, patch: FoodLogUpdateInput) => void;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function parseField(raw: string, fallback: number): number {
  const value = parseDecimalInput(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function EditFoodLogModal(props: EditFoodLogModalProps) {
  return (
    <Sheet
      visible={props.item !== null}
      title="Ubah catatan"
      onClose={props.onCancel}
    >
      {props.item ? (
        <EditForm key={props.item.id} {...props} item={props.item} />
      ) : null}
    </Sheet>
  );
}

function EditForm({
  item,
  saving = false,
  onDelete,
  onSave,
}: EditFoodLogModalProps & { item: FoodLog }) {
  const [mealType, setMealType] = useState(item.mealType);
  const [foodName, setFoodName] = useState(item.foodName);
  const [portionLabel, setPortionLabel] = useState(item.portionLabel);
  const [calories, setCalories] = useState(String(Math.round(item.calories)));
  const [protein, setProtein] = useState(formatDecimal(item.proteinG));
  const [carbs, setCarbs] = useState(formatDecimal(item.carbsG));
  const [fat, setFat] = useState(formatDecimal(item.fatG));
  // Null once a figure was typed by hand, because it no longer matches a factor.
  const [factor, setFactor] = useState<number | null>(1);
  const [errorText, setErrorText] = useState<string | null>(null);

  const handleFactor = (next: number) => {
    setFactor(next);
    setPortionLabel(
      next === 1
        ? item.portionLabel
        : `${formatDecimal(next)}x (${item.portionLabel})`
    );
    setCalories(String(Math.round(item.calories * next)));
    setProtein(formatDecimal(item.proteinG * next));
    setCarbs(formatDecimal(item.carbsG * next));
    setFat(formatDecimal(item.fatG * next));
  };

  const typed = (setValue: (text: string) => void) => (text: string) => {
    setFactor(null);
    setErrorText(null);
    setValue(text);
  };

  const handleSubmit = () => {
    const cleanName = foodName.trim();
    if (!cleanName) {
      setErrorText("Nama makanan tidak boleh kosong.");
      return;
    }
    const kcal = Math.round(parseDecimalInput(calories));
    if (!Number.isFinite(kcal) || kcal < 0 || kcal > 5000) {
      setErrorText("Isi kalori antara 0 dan 5.000 kkal.");
      return;
    }
    onSave(item.id, {
      mealType,
      foodName: cleanName,
      portionLabel: portionLabel.trim() || item.portionLabel,
      calories: kcal,
      proteinG: round1(parseField(protein, item.proteinG)),
      carbsG: round1(parseField(carbs, item.carbsG)),
      fatG: round1(parseField(fat, item.fatG)),
    });
  };

  return (
    <>
      <View style={styles.nameRow}>
        <FoodArt foodName={foodName.trim() || item.foodName} size={72} />
        <Field
          label="Nama makanan"
          value={foodName}
          onChangeText={setFoodName}
        />
      </View>
      <LabeledControl label="Waktu makan">
        <MealSlotSelector value={mealType} onChange={setMealType} />
      </LabeledControl>
      <LabeledControl label="Kalikan porsi">
        <PortionFactorSelector value={factor} onChange={handleFactor} />
      </LabeledControl>
      <View style={styles.row}>
        <Field
          label="Porsi"
          value={portionLabel}
          onChangeText={setPortionLabel}
        />
        <Field
          label="Kalori"
          unit="kkal"
          keyboardType="number-pad"
          value={calories}
          onChangeText={typed((text) => setCalories(text.replace(/\D/g, "")))}
        />
      </View>
      <View style={styles.row}>
        <Field
          label="Protein"
          unit="g"
          keyboardType="decimal-pad"
          value={protein}
          onChangeText={typed(setProtein)}
        />
        <Field
          label="Karbo"
          unit="g"
          keyboardType="decimal-pad"
          value={carbs}
          onChangeText={typed(setCarbs)}
        />
        <Field
          label="Lemak"
          unit="g"
          keyboardType="decimal-pad"
          value={fat}
          onChangeText={typed(setFat)}
        />
      </View>
      {errorText ? <ErrorNote message={errorText} /> : null}
      <View>
        <Button
          title="Simpan perubahan"
          loading={saving}
          onPress={handleSubmit}
        />
        <Button
          title="Hapus dari jurnal"
          variant="danger"
          disabled={saving}
          onPress={() => onDelete(item)}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
});
