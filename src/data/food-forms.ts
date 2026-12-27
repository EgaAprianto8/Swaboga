interface FoodForm {
  /** Foods that are about as thick and dense as each other. */
  description: string;
  /** Grams behind each cm² of plate the food covers. Left out when depth is hidden. */
  gramsPerCm2?: number;
}

/**
 * How much food lies behind 1 cm² of a photo. Measured on 89 weighed portions
 * in Buku Foto Makanan (Kemenkes, 2014), with a 23 cm plate as the ruler.
 */
export const FOOD_FORMS = {
  nasi: {
    description: "nasi, bubur padat, atau papeda yang menumpuk di piring",
    gramsPerCm2: 1.25,
  },
  umbi_utuh: {
    description: "kentang, ubi, atau singkong rebus yang utuh dan tebal",
    gramsPerCm2: 2.6,
  },
  umbi_potong: {
    description:
      "lontong, ketupat, talas, singkong, atau pisang rebus yang dipotong",
    gramsPerCm2: 1,
  },
  mie_polos: {
    description: "mie, bihun, atau pasta rebus tanpa kuah yang longgar",
    gramsPerCm2: 0.4,
  },
  mie_goreng: {
    description: "mie, bihun, kwetiau, atau nasi goreng sepiring penuh",
    gramsPerCm2: 1.2,
  },
  potong_tipis: {
    description: "kentang goreng, tumis sayur, atau potongan tipis lain",
    gramsPerCm2: 0.6,
  },
  campur_saus: {
    description: "gado-gado, urap, ketoprak, atau salad yang basah oleh saus",
    gramsPerCm2: 1,
  },
  ayam_daging: {
    description: "ayam, daging, atau jeroan tanpa tepung",
    gramsPerCm2: 0.7,
  },
  ayam_tepung: {
    description: "ayam goreng tepung atau nugget",
    gramsPerCm2: 0.7,
  },
  ikan_seafood: {
    description:
      "ikan, cumi, atau udang segar yang digoreng, dibakar, atau dipepes",
    gramsPerCm2: 0.85,
  },
  ikan_kering: {
    description: "ikan asin, teri, belut, atau lauk kering yang tipis",
    gramsPerCm2: 0.25,
  },
  sate: {
    description: "sate atau lauk kecil bertusuk",
    gramsPerCm2: 0.6,
  },
  lauk_kuah: {
    description:
      "potongan daging, ikan, atau tahu yang tergenang kuah kental di piring",
    gramsPerCm2: 0.4,
  },
  telur_dadar: {
    description: "telur dadar atau lembaran tipis",
    gramsPerCm2: 0.35,
  },
  bulat_padat: {
    description: "telur utuh, bakso, atau pentol",
    gramsPerCm2: 0.9,
  },
  gorengan: {
    description: "tahu, tempe, perkedel, kroket, risoles, atau bakwan",
    gramsPerCm2: 0.8,
  },
  kue_padat: {
    description:
      "kue basah, martabak, gorengan manis, atau roti isi yang padat",
    gramsPerCm2: 0.8,
  },
  kue_ringan: {
    description: "bolu, roti, donat, atau pizza yang berongga",
    gramsPerCm2: 0.5,
  },
  keripik: { description: "keripik", gramsPerCm2: 0.2 },
  kerupuk: { description: "kerupuk atau rempeyek", gramsPerCm2: 0.06 },
  buah: { description: "buah atau lalapan segar", gramsPerCm2: 1 },
  cairan: {
    description: "minuman, sup, soto, atau makanan berkuah di mangkuk",
  },
} satisfies Record<string, FoodForm>;

export type FoodFormId = keyof typeof FOOD_FORMS;

export const FOOD_FORM_IDS = Object.keys(FOOD_FORMS) as FoodFormId[];

export function isFoodFormId(value: unknown): value is FoodFormId {
  return typeof value === "string" && Object.hasOwn(FOOD_FORMS, value);
}

export function getGramsPerCm2(form: FoodFormId): number | undefined {
  const { gramsPerCm2 }: FoodForm = FOOD_FORMS[form];
  return gramsPerCm2;
}

/** The forms as the AI reads them with every photo. */
export const FOOD_FORMS_TEXT = [
  "BENTUK. Isi form setiap item dengan bentuk yang paling mirip tebal dan padatnya, karena aplikasi mengubah luas makanan menjadi berat dengan bentuk ini:",
  ...FOOD_FORM_IDS.map((id) => `- ${id}: ${FOOD_FORMS[id].description}`),
].join("\n");
