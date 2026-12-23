export type FoodVisualKind =
  | "egg"
  | "dairy"
  | "rice"
  | "noodle"
  | "bread"
  | "poultry"
  | "meat"
  | "fish"
  | "soy"
  | "veggie"
  | "fruit"
  | "coffee_tea"
  | "snack"
  | "meal";

/**
 * Classifies an Indonesian or English food label into a distinct visual icon
 * category so parsed meals & short food rows show rich per-item icons.
 */
export function inferFoodVisualKind(foodName: string): FoodVisualKind {
  const lower = foodName.toLowerCase();

  if (/\b(telur|egg|dadar|ceplok|omlet|omelet|puyuh)\b/.test(lower)) {
    return "egg";
  }
  if (/\b(susu|milk|yoghurt|yogurt|keju|cheese|krim|es krim)\b/.test(lower)) {
    return "dairy";
  }
  if (/\b(kopi|coffee|teh|tea|latte|matcha|jus|juice|air kelapa|kelapa muda|minum)\b/.test(lower)) {
    return "coffee_tea";
  }
  if (/\b(mie|mi |bihun|spaghetti|pasta|kwetiau|bakmi|ramen)\b/.test(lower)) {
    return "noodle";
  }
  if (/\b(roti|bread|toast|sandwich|burger|bakpao|cake|bolu|biskuit|pastel|risoles|martabak|kue|coklat|donat)\b/.test(lower)) {
    return "bread";
  }
  if (/\b(nasi|beras|bubur|lontong|ketupat|ketan|sereal|oat)\b/.test(lower)) {
    return "rice";
  }
  if (/\b(ayam|chicken|bebek|itik|unggas)\b/.test(lower)) {
    return "poultry";
  }
  if (/\b(ikan|salmon|tuna|tongkol|kembung|lele|bandeng|mujair|gurame|patin|udang|cumi|kerang|pempek|sarden)\b/.test(lower)) {
    return "fish";
  }
  if (/\b(daging|sapi|beef|rendang|rawon|bakso|empal|sate|kornet|sosis|kambing|steak|soto|coto)\b/.test(lower)) {
    return "meat";
  }
  if (/\b(tempe|tahu|tofu|oncom|kacang|edamame|kedelai)\b/.test(lower)) {
    return "soy";
  }
  if (/\b(bayam|kangkung|sayur|salad|gado|karedok|cap cai|capcay|wortel|brokoli|buncis|sawi|kubis|timun|tomat|terung|lalap|pecel|gudeg)\b/.test(lower)) {
    return "veggie";
  }
  if (/\b(apel|pisang|jeruk|mangga|pepaya|semangka|melon|alpukat|buah|anggur|stroberi|nanas|salak|pir)\b/.test(lower)) {
    return "fruit";
  }
  if (/\b(keripik|kripik|kerupuk|gorengan|bakwan|camilan|snack|kacang goreng)\b/.test(lower)) {
    return "snack";
  }
  return "meal";
}

export type FoodArtName =
  | "ayam"
  | "bayam"
  | "biskuit"
  | "daging"
  | "gado"
  | "ikan"
  | "jeruk"
  | "kuah"
  | "mie"
  | "nasi"
  | "piring-kecil"
  | "pisang"
  | "roti"
  | "susu"
  | "tahu"
  | "teh"
  | "telur"
  | "telur-rebus"
  | "tempe";

const ART_BY_KIND: Record<FoodVisualKind, FoodArtName> = {
  egg: "telur",
  dairy: "susu",
  rice: "nasi",
  noodle: "mie",
  bread: "roti",
  poultry: "ayam",
  meat: "daging",
  fish: "ikan",
  soy: "tempe",
  veggie: "bayam",
  fruit: "jeruk",
  coffee_tea: "teh",
  snack: "biskuit",
  meal: "piring-kecil",
};

/** Dishes whose drawing differs from the general one for their kind. */
const ART_BY_DISH: readonly [RegExp, FoodArtName][] = [
  [/\bnasi (ayam|goreng|uduk|kuning|padang|campur|liwet|telur|ikan)\b/, "piring-kecil"],
  [/\b(gado|karedok|pecel|ketoprak|lotek)\b/, "gado"],
  [/\b(bakso|soto|rawon|coto|sop|sup|gulai)\b/, "kuah"],
  [/\bpisang\b/, "pisang"],
  [/\b(tahu|tofu)\b/, "tahu"],
  [/\b(biskuit|cookies|wafer)\b/, "biskuit"],
  [/\btelur (ayam )?(rebus|asin|puyuh)\b/, "telur-rebus"],
];

/** Picks the drawing that stands for a logged food. */
export function inferFoodArt(foodName: string): FoodArtName {
  const lower = foodName.toLowerCase();
  const dish = ART_BY_DISH.find(([pattern]) => pattern.test(lower));
  return dish ? dish[1] : ART_BY_KIND[inferFoodVisualKind(foodName)];
}
