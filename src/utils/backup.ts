export const BACKUP_SCHEMA = 1;
/** The security rules refuse longer parts, and Firestore stops at 1 MiB. */
const MAX_PART_LENGTH = 900_000;

type Cell = string | number | null;
export type BackupRow = Record<string, Cell>;

/** Rows of the on-device database, by table. */
export type BackupTables = Record<BackupTable, BackupRow[]>;

/** Columns that are saved, which also limits what a backup can write. */
export const BACKUP_COLUMNS = {
  app_settings: ["key", "value"],
  user_profile: [
    "id",
    "name",
    "gender",
    "age",
    "height_cm",
    "weight_kg",
    "target_weight_kg",
    "activity_level",
    "goal",
    "bmr",
    "tdee",
    "daily_calories",
    "target_protein_g",
    "target_carbs_g",
    "target_fat_g",
    "daily_water_ml",
    "updated_at",
  ],
  food_logs: [
    "id",
    "date_key",
    "meal_type",
    "food_name",
    "portion_label",
    "calories",
    "protein_g",
    "carbs_g",
    "fat_g",
    "source",
    "notes",
    "created_at",
  ],
  water_logs: ["date_key", "amount_ml", "updated_at"],
  weight_logs: ["id", "date_key", "weight_kg", "created_at"],
  barcode_products: [
    "barcode",
    "name",
    "portion_label",
    "calories",
    "protein_g",
    "carbs_g",
    "fat_g",
    "updated_at",
  ],
} as const;

export type BackupTable = keyof typeof BACKUP_COLUMNS;

export const BACKUP_TABLES = Object.keys(BACKUP_COLUMNS) as BackupTable[];

export const MAIN_PART = "main";

interface MainPayload {
  schema: number;
  /** Tells this phone's own backup apart from one made on another phone. */
  deviceId: string;
  /** Hash of every other part, so a restore can tell that nothing is missing. */
  parts: Record<string, string>;
  tables: Omit<BackupTables, "food_logs">;
}

/** Payload of each part by its id. */
export type BackupParts = Record<string, string>;

/** Short fingerprint (cyrb53) to spot changes. Not meant for security. */
export function hashText(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** One part per month of food, so a normal day uploads only the current month. */
export function splitBackup(
  tables: BackupTables,
  deviceId: string
): BackupParts {
  const { food_logs: foodLogs, ...rest } = tables;
  const months = new Map<string, BackupRow[]>();
  for (const row of foodLogs) {
    const id = `food-${String(row.date_key).slice(0, 7)}`;
    const rows = months.get(id);
    if (rows) rows.push(row);
    else months.set(id, [row]);
  }

  const parts: BackupParts = {};
  const hashes: Record<string, string> = {};
  for (const id of [...months.keys()].sort()) {
    parts[id] = JSON.stringify(months.get(id));
    hashes[id] = hashText(parts[id]);
  }
  const main: MainPayload = {
    schema: BACKUP_SCHEMA,
    deviceId,
    parts: hashes,
    tables: rest,
  };
  parts[MAIN_PART] = JSON.stringify(main);

  if (Object.values(parts).some((part) => part.length >= MAX_PART_LENGTH)) {
    throw new Error("Catatan terlalu besar untuk dicadangkan.");
  }
  return parts;
}

export function readMainPart(payload: string): MainPayload {
  let main: MainPayload;
  try {
    main = JSON.parse(payload) as MainPayload;
  } catch {
    throw new Error("Cadangan tidak bisa dibaca.");
  }
  if (typeof main?.schema !== "number" || !main.parts || !main.tables) {
    throw new Error("Cadangan tidak bisa dibaca.");
  }
  if (main.schema > BACKUP_SCHEMA) {
    throw new Error(
      "Cadangan ini dibuat Kaloop yang lebih baru. Perbarui Kaloop dulu."
    );
  }
  return main;
}

export function joinBackup(parts: BackupParts): BackupTables {
  if (!parts[MAIN_PART]) throw new Error("Cadangan tidak lengkap.");
  const main = readMainPart(parts[MAIN_PART]);
  const foodLogs: BackupRow[] = [];
  for (const [id, hash] of Object.entries(main.parts)) {
    const payload = parts[id];
    if (payload === undefined || hashText(payload) !== hash) {
      throw new Error("Cadangan tidak lengkap. Coba lagi sebentar lagi.");
    }
    foodLogs.push(...(JSON.parse(payload) as BackupRow[]));
  }
  return { ...main.tables, food_logs: foodLogs };
}

export interface BackupChanges {
  upload: BackupParts;
  remove: string[];
}

/** Compares with the parts saved before. Null when nothing has changed. */
export function diffBackup(
  parts: BackupParts,
  savedHashes: Record<string, string>
): BackupChanges | null {
  const upload: BackupParts = {};
  for (const [id, payload] of Object.entries(parts)) {
    if (savedHashes[id] !== hashText(payload)) upload[id] = payload;
  }
  const remove = Object.keys(savedHashes).filter((id) => !(id in parts));
  if (Object.keys(upload).length === 0 && remove.length === 0) return null;
  // The main part lists the others and carries the version, so it always goes along.
  upload[MAIN_PART] = parts[MAIN_PART];
  return { upload, remove };
}

export function hashParts(parts: BackupParts): Record<string, string> {
  return Object.fromEntries(
    Object.entries(parts).map(([id, payload]) => [id, hashText(payload)])
  );
}
