import { type ReactNode, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Button } from "@/components/button";
import {
  ErrorNote,
  IconButton,
  PortionFactorSelector,
  Segmented,
  TextLink,
} from "@/components/controls";
import { FoodCutout } from "@/components/food-outlines";
import { Icon } from "@/components/icon";
import { MealSlotSelector } from "@/components/meal-slot-selector";
import { StickyFooter } from "@/components/sticky-footer";
import { Field, ThemedInput } from "@/components/themed-input";
import { ThemedText } from "@/components/themed-text";
import type {
  AnalysisReview,
  ReviewEntry,
} from "@/hooks/use-analysis-review";
import { useLogTarget } from "@/hooks/use-log-target";
import { useAppTheme } from "@/hooks/use-theme-mode";
import type { AnalyzedFoodItem } from "@/services/food-photo-analyzer";
import { resolveFoodTextToNutrition } from "@/services/food-text-resolver";
import type { FoodSource, MealType } from "@/types/nutrition";
import { MAX_FOOD_TEXT_LENGTH } from "@/utils/ai-guard";
import {
  canStepDown,
  chooseFood,
  isAdjusted,
  setNutrient,
  setWeight,
  stepPortion,
  toItem,
} from "@/utils/analyzed-portion";
import { triggerSelectionHaptic, triggerSuccessHaptic } from "@/utils/haptics";
import { formatDecimal, formatNumber, parseDecimalInput } from "@/utils/number";
import type { PhotoOutlines } from "@/utils/photo-outlines";

type CorrectFood = (
  food: AnalyzedFoodItem,
  correction: string
) => Promise<AnalyzedFoodItem>;

/** Lets the user correct portions and foods before they are saved. */
export function AnalysisReviewList({
  review,
  photo,
  onCorrect,
  apiKey,
  mealType,
  onChangeMealType,
  headerRight,
}: {
  review: AnalysisReview;
  /** The photo in which the foods are outlined. */
  photo?: PhotoOutlines;
  /** Looks at the photo again for a food the user has named. */
  onCorrect?: CorrectFood;
  apiKey: string | null;
  mealType: MealType;
  onChangeMealType: (next: MealType) => void;
  headerRight?: ReactNode;
}) {
  const { palette } = useAppTheme();
  const { analysis, entries, plateFactor } = review;
  const [openKey, setOpenKey] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <View>
      <View style={styles.header}>
        <ThemedText variant="section" style={styles.title}>
          Porsinya sudah pas?
        </ThemedText>
        {headerRight}
      </View>
      <MealSlotSelector value={mealType} onChange={onChangeMealType} />
      <View style={styles.plate}>
        <ThemedText variant="subhead">Seluruh piring</ThemedText>
        <PortionFactorSelector
          value={plateFactor}
          onChange={review.setPlateFactor}
          style={styles.flexOne}
        />
      </View>

      {analysis?.confidence === "low" ? (
        <ThemedText variant="caption" style={styles.note}>
          Porsinya sulit dipastikan, jadi cek jumlahnya.
        </ThemedText>
      ) : null}
      {analysis?.unmatchedFoods?.length ? (
        <ThemedText
          variant="caption"
          style={[styles.note, { color: palette.danger }]}
        >
          Belum terhitung: {analysis.unmatchedFoods.join(", ")}.
        </ThemedText>
      ) : null}

      <View style={styles.items}>
        {entries.map((entry) => (
          <ReviewItem
            key={entry.key}
            entry={entry}
            photo={photo}
            onCorrect={entry.source === "scan" ? onCorrect : undefined}
            plateFactor={plateFactor}
            apiKey={apiKey}
            open={openKey === entry.key}
            onToggle={() =>
              setOpenKey(openKey === entry.key ? null : entry.key)
            }
            review={review}
          />
        ))}
      </View>

      {adding ? (
        <FoodTextField
          apiKey={apiKey}
          label="Makanan yang terlewat"
          placeholder="Misalnya: sambal 1 sendok"
          actionTitle="Tambah"
          onResolved={(items, source) => {
            review.append(items, source);
            setAdding(false);
          }}
        />
      ) : (
        <TextLink
          title="Tambah yang terlewat"
          icon="plus"
          onPress={() => setAdding(true)}
        />
      )}
      {analysis?.modelUsed && analysis.notes ? (
        <ThemedText variant="caption" style={styles.note}>
          {analysis.notes}
        </ThemedText>
      ) : null}
    </View>
  );
}

function ReviewItem({
  entry,
  photo,
  onCorrect,
  plateFactor,
  apiKey,
  open,
  onToggle,
  review,
}: {
  entry: ReviewEntry;
  photo?: PhotoOutlines;
  onCorrect?: CorrectFood;
  plateFactor: number;
  apiKey: string | null;
  open: boolean;
  onToggle: () => void;
  review: AnalysisReview;
}) {
  const { palette } = useAppTheme();
  const [editing, setEditing] = useState(false);
  const item = toItem(entry.food, plateFactor);
  const { base } = entry.food;
  const checkText =
    base.check === "nutrition"
      ? "cek gizinya"
      : base.check === "portion" && !isAdjusted(entry.food)
        ? "cek porsinya"
        : null;
  const portion = item.portionLabel.replace(/\s*\([^)]*\)\s*$/, "");

  return (
    <View style={[styles.item, { borderBottomColor: palette.separator }]}>
      <View style={styles.itemRow}>
        {photo && base.outlines?.length ? (
          <View style={styles.cutout}>
            <FoodCutout photo={photo} outlines={base.outlines} size={52} />
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => {
            triggerSelectionHaptic();
            onToggle();
          }}
          style={({ pressed }) => [
            styles.itemName,
            pressed && styles.pressed,
          ]}
        >
          <ThemedText numberOfLines={2} style={{ fontWeight: "700" }}>
            {item.name}
          </ThemedText>
          <View style={styles.itemInfo}>
            <ThemedText variant="caption" style={styles.itemFigures}>
              {formatNumber(item.calories)} kkal
              {item.estimatedGrams > 0
                ? `, ${formatNumber(item.estimatedGrams)} g`
                : ""}
              {checkText ? (
                <ThemedText variant="caption" style={{ color: palette.danger }}>
                  , {checkText}
                </ThemedText>
              ) : null}
            </ThemedText>
            <Icon
              name={open ? "up" : "down"}
              size={15}
              color={palette.textMuted}
            />
          </View>
        </Pressable>
        <StepButton
          icon="minus"
          label={`Kurangi ${item.name}`}
          disabled={!canStepDown(entry.food)}
          onPress={() => review.update(entry.key, (food) => stepPortion(food, -1))}
        />
        <ThemedText
          variant="subhead"
          numberOfLines={2}
          style={[styles.portion, { color: palette.text }]}
        >
          {portion}
        </ThemedText>
        <StepButton
          icon="plus"
          label={`Tambah ${item.name}`}
          onPress={() => review.update(entry.key, (food) => stepPortion(food, 1))}
        />
      </View>

      {entry.options ? (
        <Segmented
          options={entry.options.map((option) => ({
            value: option.name,
            label: option.name,
          }))}
          value={base.name}
          onChange={(name) => {
            const choice = entry.options?.find((option) => option.name === name);
            if (choice) {
              review.update(entry.key, (food) => chooseFood(food, choice));
            }
          }}
          style={styles.options}
        />
      ) : null}

      {open ? (
        <View style={styles.details}>
          <ThemedText variant="caption" style={{ color: palette.text }}>
            Protein {formatNumber(item.proteinG, 1)} g, karbo{" "}
            {formatNumber(item.carbsG, 1)} g, lemak{" "}
            {formatNumber(item.fatG, 1)} g
          </ThemedText>
          <FoodTextField
            apiKey={apiKey}
            label={`Ganti ${item.name}`}
            placeholder="Ganti jadi, misalnya: ayam bakar"
            actionTitle="Ganti"
            resolve={
              onCorrect &&
              (async (text) => ({
                items: [await onCorrect(base, text)],
                source: "scan",
              }))
            }
            onResolved={(items, source, text) =>
              review.replace(entry.key, items, source, !/\d/.test(text))
            }
          />
          {editing ? (
            <NutritionFields
              entry={entry}
              item={item}
              plateFactor={plateFactor}
              review={review}
            />
          ) : null}
          <View style={styles.actions}>
            <TextLink
              title={editing ? "Selesai mengubah" : "Ubah angka gizi"}
              onPress={() => setEditing(!editing)}
            />
            <TextLink
              title="Hapus"
              accessibilityLabel={`Hapus ${item.name}`}
              color={palette.danger}
              onPress={() => review.remove(entry.key)}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: "minus" | "plus";
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <IconButton
      icon={icon}
      label={label}
      size={40}
      iconSize={18}
      color={palette.accentText}
      background={palette.surfaceElevated}
      disabled={disabled}
      onPress={onPress}
    />
  );
}

function NutritionFields({
  entry,
  item,
  plateFactor,
  review,
}: {
  entry: ReviewEntry;
  item: AnalyzedFoodItem;
  plateFactor: number;
  review: AnalysisReview;
}) {
  const setField =
    (field: "calories" | "proteinG" | "carbsG" | "fatG") => (value: number) =>
      review.update(entry.key, (food) =>
        setNutrient(food, field, value / plateFactor)
      );
  return (
    <>
      <View style={styles.fields}>
        <NumberField
          label="Berat"
          unit="g"
          value={item.estimatedGrams}
          min={1}
          onChange={(grams) =>
            review.update(entry.key, (food) =>
              setWeight(food, grams / plateFactor)
            )
          }
        />
        <NumberField
          label="Kalori"
          unit="kkal"
          value={item.calories}
          onChange={setField("calories")}
        />
      </View>
      <View style={styles.fields}>
        <NumberField
          label="Protein"
          unit="g"
          value={item.proteinG}
          onChange={setField("proteinG")}
        />
        <NumberField
          label="Karbo"
          unit="g"
          value={item.carbsG}
          onChange={setField("carbsG")}
        />
        <NumberField
          label="Lemak"
          unit="g"
          value={item.fatG}
          onChange={setField("fatG")}
        />
      </View>
    </>
  );
}

function NumberField({
  label,
  unit,
  value,
  min = 0,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min?: number;
  onChange: (value: number) => void;
}) {
  // Keeps partial input such as "12," on screen until the field loses focus.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Field
      label={label}
      unit={unit}
      keyboardType="decimal-pad"
      selectTextOnFocus
      value={draft ?? formatDecimal(value)}
      onChangeText={(text) => {
        setDraft(text);
        const next = parseDecimalInput(text);
        if (Number.isFinite(next) && next >= min) onChange(next);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

interface ResolvedFoods {
  items: AnalyzedFoodItem[];
  source: FoodSource;
}

async function lookUpText(
  rawText: string,
  apiKey: string | null
): Promise<ResolvedFoods> {
  const { analysis, source } = await resolveFoodTextToNutrition({
    rawText,
    apiKey,
  });
  return { items: analysis.items, source };
}

/** Works out the nutrition of a short food text, such as a replacement. */
function FoodTextField({
  apiKey,
  label,
  placeholder,
  actionTitle,
  resolve,
  onResolved,
}: {
  apiKey: string | null;
  label: string;
  placeholder: string;
  actionTitle: string;
  /** Used instead of looking up only the text. */
  resolve?: (text: string) => Promise<ResolvedFoods>;
  onResolved: (
    items: AnalyzedFoodItem[],
    source: FoodSource,
    text: string
  ) => void;
}) {
  const { palette } = useAppTheme();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const submit = async () => {
    if (loading) return;
    setLoading(true);
    setErrorText(null);
    try {
      const { items, source } = await (resolve?.(text) ??
        lookUpText(text, apiKey));
      triggerSuccessHaptic();
      onResolved(items, source, text);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Makanan ini belum bisa dihitung."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.textField}>
      <View style={styles.fields}>
        <ThemedInput
          accessibilityLabel={label}
          placeholder={placeholder}
          maxLength={MAX_FOOD_TEXT_LENGTH}
          returnKeyType="done"
          editable={!loading}
          value={text}
          onChangeText={(next) => {
            setErrorText(null);
            setText(next);
          }}
          onSubmitEditing={() => void submit()}
          style={[
            styles.textInput,
            {
              backgroundColor: palette.bg,
              borderColor: palette.inputBorder,
            },
          ]}
        />
        <Button
          title={actionTitle}
          variant="secondary"
          size="sm"
          loading={loading}
          disabled={!text.trim()}
          onPress={() => void submit()}
        />
      </View>
      {errorText ? <ErrorNote message={errorText} /> : null}
    </View>
  );
}

/** Total of the reviewed foods and the button that saves them. */
export function AnalysisReviewFooter({
  review,
  mealType,
  saving,
  onSave,
}: {
  review: AnalysisReview;
  mealType: MealType;
  saving: boolean;
  onSave: () => void;
}) {
  const { totals } = review;
  const logTarget = useLogTarget(mealType);
  const grams = (value: number) => formatNumber(Math.round(value));
  return (
    <StickyFooter>
      <View style={styles.total}>
        <ThemedText>
          <ThemedText style={styles.totalValue}>
            {formatNumber(totals.calories)}
          </ThemedText>{" "}
          kkal
        </ThemedText>
        <ThemedText variant="caption" style={styles.totalMacros}>
          Protein {grams(totals.proteinG)} g, karbo {grams(totals.carbsG)} g,
          lemak {grams(totals.fatG)} g
        </ThemedText>
      </View>
      <Button
        title={`Simpan ke ${logTarget}`}
        loading={saving}
        disabled={review.items.length === 0}
        onPress={onSave}
      />
    </StickyFooter>
  );
}

export function AnalyzingNote({ title }: { title: string }) {
  const { palette } = useAppTheme();
  return (
    <View accessibilityLiveRegion="polite" style={styles.analyzing}>
      <ActivityIndicator size="large" color={palette.accent} />
      <ThemedText variant="headline">{title}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  header: {
    minHeight: 44,
    marginBottom: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 21,
    lineHeight: 27,
  },
  plate: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  note: {
    marginTop: 10,
  },
  items: {
    marginTop: 6,
  },
  item: {
    borderBottomWidth: 1,
  },
  itemRow: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  cutout: {
    marginRight: 8,
  },
  itemName: {
    flex: 1,
    minWidth: 0,
    minHeight: 60,
    paddingVertical: 8,
    justifyContent: "center",
  },
  itemInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  itemFigures: {
    flexShrink: 1,
  },
  portion: {
    width: 82,
    fontWeight: "700",
    textAlign: "center",
  },
  options: {
    paddingBottom: 12,
  },
  details: {
    paddingBottom: 8,
    gap: 10,
  },
  actions: {
    flexDirection: "row",
    gap: 20,
  },
  fields: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  textField: {
    gap: 8,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    height: 46,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderRadius: 14,
    borderCurve: "continuous",
    fontSize: 14,
  },
  total: {
    marginBottom: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 10,
  },
  totalValue: {
    fontSize: 34,
    lineHeight: 42,
    fontWeight: "800",
    letterSpacing: -1.2,
  },
  totalMacros: {
    flexShrink: 1,
  },
  analyzing: {
    paddingVertical: 40,
    alignItems: "center",
    gap: 14,
  },
});
