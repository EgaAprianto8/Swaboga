import { getTkpiFoodById } from "./tkpi";

type Range = readonly [min: number, max: number];

export interface FoodGroup {
  /** What the food looks like and which dishes belong here. */
  description: string;
  /** The macro that normally supplies most of the energy. */
  mainly: string;
  /** Limits per 100 g as eaten. Left out for foods that vary too much. */
  limits?: { kcal: Range; protein: Range; carbs: Range; fat: Range };
  /** Measured TKPI rows shown to the AI as typical figures: [name, id]. */
  examples: readonly (readonly [name: string, tkpiId: string])[];
}

/**
 * Indonesian foods by how they are cooked, because frying or coconut milk
 * changes the figures more than the main ingredient does. The limits are wide
 * on purpose: they catch impossible answers, not unusual recipes.
 */
export const FOOD_GROUPS = {
  pokok: {
    description:
      "nasi, lontong, ketupat, bubur, jagung, singkong, ubi, atau kentang tanpa digoreng",
    mainly: "karbohidrat",
    limits: { kcal: [40, 260], protein: [0, 9], carbs: [8, 55], fat: [0, 9] },
    examples: [
      ["nasi putih", "tkpi_0022"],
      ["nasi merah", "tkpi_0026"],
      ["nasi tim", "tkpi_0023"],
      ["nasi uduk atau gurih", "tkpi_0111"],
      ["singkong kukus", "tkpi_0176"],
      ["ubi kukus", "tkpi_0179"],
    ],
  },
  nasi_mie_campur: {
    description:
      "nasi goreng, mie goreng, mie ayam, mie bakso, kwetiau, bihun, atau nasi yang sudah tercampur lauk",
    mainly: "karbohidrat, ditambah lemak dari minyak",
    limits: { kcal: [60, 330], protein: [1, 16], carbs: [7, 50], fat: [0.5, 20] },
    examples: [
      ["mie ayam", "tkpi_0106"],
      ["mie bakso", "tkpi_0107"],
      ["mie aceh rebus", "tkpi_0105"],
      ["nasi rames", "tkpi_0113"],
    ],
  },
  hewani_tanpa_goreng: {
    description:
      "ayam, daging, ikan, atau seafood yang dibakar, dipanggang, direbus, dikukus, atau dipepes, termasuk sate",
    mainly: "protein",
    limits: { kcal: [70, 380], protein: [9, 45], carbs: [0, 24], fat: [0.3, 30] },
    examples: [
      ["ikan patin bakar", "tkpi_0967"],
      ["ikan mujair pepes", "tkpi_0964"],
      ["ikan mas pepes", "tkpi_0962"],
      ["ayam taliwang", "tkpi_0805"],
    ],
  },
  hewani_goreng: {
    description:
      "ayam, daging, ikan, atau seafood yang digoreng, termasuk yang berbalut tepung",
    mainly: "protein, lalu lemak",
    limits: { kcal: [140, 520], protein: [10, 55], carbs: [0, 34], fat: [2, 36] },
    examples: [
      ["ayam goreng dada", "tkpi_0799"],
      ["ayam goreng paha", "tkpi_0804"],
      ["ayam goreng tepung", "tkpi_0797"],
      ["bebek goreng", "tkpi_0774"],
      ["empal goreng", "tkpi_0817"],
      ["ikan mujair goreng", "tkpi_0963"],
      ["cumi goreng", "tkpi_0946"],
    ],
  },
  hewani_berbumbu: {
    description:
      "rendang, gulai, opor, kalio, semur, balado, rica-rica, atau lauk hewani lain yang berbumbu kental",
    mainly: "protein dan lemak",
    limits: { kcal: [50, 500], protein: [3, 42], carbs: [0, 30], fat: [0.4, 45] },
    examples: [
      ["rendang sapi", "tkpi_0833"],
      ["kalio ayam", "tkpi_0820"],
      ["gulai kambing", "tkpi_0818"],
      ["gulai ikan", "tkpi_1006"],
      ["gurame asam manis", "tkpi_1010"],
    ],
  },
  berkuah: {
    description:
      "soto, sop, rawon, tekwan, atau bakso kuah, dengan berat termasuk kuahnya",
    mainly: "air, jadi rendah kalori per 100 g; naik jika bersantan",
    limits: { kcal: [15, 190], protein: [0.5, 15], carbs: [0, 20], fat: [0, 16] },
    examples: [
      ["soto kudus", "tkpi_0849"],
      ["soto bandung", "tkpi_0845"],
      ["soto betawi", "tkpi_0847"],
      ["rawon", "tkpi_0832"],
      ["sop buntut", "tkpi_0839"],
      ["sayur sop", "tkpi_0601"],
      ["sayur asem", "tkpi_0595"],
    ],
  },
  telur: {
    description: "telur rebus, ceplok, dadar, asin, atau berbumbu",
    mainly: "lemak dan protein, hampir tanpa karbohidrat",
    limits: { kcal: [110, 360], protein: [7, 22], carbs: [0, 16], fat: [6, 32] },
    examples: [
      ["telur ayam", "tkpi_1039"],
      ["telur dadar", "tkpi_1049"],
      ["kalio telur", "tkpi_1055"],
    ],
  },
  tahu_tempe: {
    description: "tahu, tempe, atau oncom, digoreng atau tidak",
    mainly: "protein; jika digoreng, lemak ikut tinggi",
    limits: { kcal: [55, 430], protein: [4, 28], carbs: [0, 32], fat: [0.5, 32] },
    examples: [
      ["tahu goreng", "tkpi_0358"],
      ["tahu telur", "tkpi_0359"],
      ["tempe goreng", "tkpi_0379"],
      ["tempe tanpa digoreng", "tkpi_0378"],
    ],
  },
  sayur_polos: {
    description: "sayur rebus, kukus, lalap, atau salad tanpa saus",
    mainly: "air dan serat, jadi sangat rendah kalori",
    limits: { kcal: [8, 100], protein: [0, 9], carbs: [0.5, 18], fat: [0, 4] },
    examples: [
      ["bayam rebus", "tkpi_0550"],
      ["kangkung rebus", "tkpi_0562"],
      ["buncis rebus", "tkpi_0551"],
      ["wortel rebus", "tkpi_0568"],
      ["daun singkong rebus", "tkpi_0556"],
    ],
  },
  sayur_berbumbu: {
    description:
      "tumisan, urap, lodeh, gudeg, gado-gado, pecel, karedok, ketoprak, atau salad dengan saus",
    mainly: "karbohidrat dan lemak dari minyak, santan, atau bumbu kacang",
    limits: { kcal: [20, 260], protein: [0.3, 13], carbs: [0.5, 30], fat: [0.3, 22] },
    examples: [
      ["cap cai", "tkpi_0578"],
      ["gado-gado", "tkpi_0579"],
      ["ketoprak", "tkpi_0081"],
      ["karedok", "tkpi_0585"],
      ["gudeg", "tkpi_0580"],
      ["pelecing kangkung", "tkpi_0592"],
    ],
  },
  gorengan_kerupuk: {
    description:
      "bakwan, pastel, kentang goreng, keripik, kerupuk, atau emping",
    mainly: "karbohidrat dan lemak",
    limits: { kcal: [130, 620], protein: [0, 42], carbs: [10, 82], fat: [3, 45] },
    examples: [
      ["bakwan", "tkpi_0052"],
      ["pastel", "tkpi_0117"],
      ["kerupuk udang", "tkpi_0213"],
      ["emping", "tkpi_0345"],
      ["keripik tempe", "tkpi_0336"],
    ],
  },
  roti_kue: {
    description: "roti, martabak, pempek, siomay, kue, atau jajanan pasar",
    mainly: "karbohidrat",
    limits: { kcal: [90, 600], protein: [0.3, 18], carbs: [8, 85], fat: [0, 43] },
    examples: [
      ["roti putih", "tkpi_0045"],
      ["martabak telur", "tkpi_0103"],
      ["pempek kapal selam", "tkpi_1021"],
      ["onde-onde", "tkpi_0115"],
      ["kelepon", "tkpi_0079"],
    ],
  },
  buah: {
    description: "buah segar yang bisa dimakan, tanpa kulit dan biji",
    mainly: "karbohidrat dari gula alami, hampir tanpa protein",
    limits: { kcal: [15, 190], protein: [0, 4], carbs: [2, 45], fat: [0, 16] },
    examples: [
      ["pisang ambon", "tkpi_0683"],
      ["pepaya", "tkpi_0682"],
      ["semangka", "tkpi_0714"],
      ["jeruk manis", "tkpi_0648"],
    ],
  },
  minuman: {
    description: "minuman; nilainya terutama dari gula, susu, atau santan",
    mainly: "karbohidrat dari gula, atau nol jika tawar",
    limits: { kcal: [0, 200], protein: [0, 8], carbs: [0, 40], fat: [0, 14] },
    examples: [
      ["susu kedelai", "tkpi_0356"],
      ["air kelapa muda", "tkpi_1146"],
    ],
  },
  lain: {
    description: "sambal, saus, kacang, cokelat, atau makanan di luar kelompok lain",
    mainly: "tidak tentu",
    examples: [["kecap", "tkpi_1137"]],
  },
} satisfies Record<string, FoodGroup>;

export type FoodGroupId = keyof typeof FOOD_GROUPS;

export const FOOD_GROUP_IDS = Object.keys(FOOD_GROUPS) as FoodGroupId[];

export function isFoodGroupId(value: unknown): value is FoodGroupId {
  return typeof value === "string" && Object.hasOwn(FOOD_GROUPS, value);
}

/**
 * Weights that were actually published, as eaten unless noted:
 * - rice per plate: weighed in 32 Bogor restaurants,
 *   https://jai.ipb.ac.id/index.php/jgizipangan/article/download/7250/5662
 * - eggs, fish, empal, and tempe: household measures weighed by IPB,
 *   https://journal.ipb.ac.id/index.php/jgizipangan/article/download/4447/2988
 * - rice per cup and tofu: Permenkes 41/2014,
 *   https://peraturan.go.id/files/bn1110-2014.pdf
 * - soup and noodles with meatballs: Buku Foto Makanan, Kemenkes 2014
 */
const PORTION_WEIGHTS = [
  "nasi 1 piring rumah makan 170 sampai 185 g, ¾ gelas 100 g",
  "mie bakso 1 porsi dengan kuah 400 g",
  "sayur sop 1 mangkuk dengan kuah 250 g",
  "telur ceplok atau dadar 1 butir 57 g",
  "ikan mas goreng 1 ekor 120 g, lele goreng 1 ekor 130 g, sekitar 80% bisa dimakan",
  "bandeng 1 potong 80 g",
  "empal goreng 1 potong 23 g",
  "tempe 1 potong 25 g, tahu 1 potong 50 g",
] as const;

function describeGroup(id: FoodGroupId): string {
  const { description, mainly, examples }: FoodGroup = FOOD_GROUPS[id];
  const figures = examples.flatMap(([name, tkpiId]) => {
    const food = getTkpiFoodById(tkpiId);
    return food
      ? [`${name} ${food.kcal}/${food.protein}/${food.carbs}/${food.fat}`]
      : [];
  });
  return `- ${id}: ${description}. Utamanya ${mainly}. ${figures.join("; ")}.`;
}

/** The library as the AI reads it with every photo. */
export const FOOD_LIBRARY_TEXT = [
  "PUSTAKA MAKANAN INDONESIA",
  "Kelompok makanan. Angka contoh per 100 g siap makan: kkal/protein/karbohidrat/lemak, dari TKPI.",
  ...FOOD_GROUP_IDS.map(describeGroup),
  "Berat yang pernah ditimbang, sebagai pembanding:",
  ...PORTION_WEIGHTS.map((line) => `- ${line}`),
].join("\n");

const LIMIT_LABELS = [
  ["kcal", "kalori", "kkal"],
  ["protein", "protein", "g"],
  ["carbs", "karbohidrat", "g"],
  ["fat", "lemak", "g"],
] as const;

/** Words that say how much there is of a food, not what it is. */
const SIZE_WORDS = new Set([
  "kecil",
  "sedang",
  "besar",
  "utuh",
  "potong",
  "potongan",
  "iris",
  "irisan",
]);

/** The same for "Rendang Sapi A" and "2 potong rendang sapi". */
const libraryKey = (name: string) =>
  name
    .toLowerCase()
    .split(/[^\p{L}\d]+/u)
    .filter((word) => /^\p{L}{2,}$/u.test(word) && !SIZE_WORDS.has(word))
    .sort()
    .join(" ");

const GROUP_BY_FOOD = new Map(
  FOOD_GROUP_IDS.flatMap((group) =>
    FOOD_GROUPS[group].examples.map(([name, tkpiId]) => [
      libraryKey(name.split(" atau ")[0]),
      { group, tkpiId },
    ] as const)
  )
);

/**
 * The library food with exactly this name. Any other word, such as "isi" or
 * "balado", can change the figures, so those foods are not matched.
 */
export function findLibraryFood(name: string) {
  const match = GROUP_BY_FOOD.get(libraryKey(name));
  const food = match && getTkpiFoodById(match.tkpiId);
  return food ? { group: match.group, food } : undefined;
}

/** Explains which figure per 100 g falls outside its food group, or returns null. */
export function findGroupIssue(
  group: FoodGroupId,
  per100g: { kcal: number; protein: number; carbs: number; fat: number }
): string | null {
  const { limits }: FoodGroup = FOOD_GROUPS[group];
  if (!limits) return null;
  for (const [key, label, unit] of LIMIT_LABELS) {
    const [min, max] = limits[key];
    const value = per100g[key];
    if (value < min || value > max) {
      return `${label} ${Math.round(value * 10) / 10} ${unit} per 100 g tidak lazim, umumnya ${min} sampai ${max} ${unit}`;
    }
  }
  return null;
}
