import assert from "node:assert/strict";
import test from "node:test";

import {
  BACKUP_COLUMNS,
  type BackupRow,
  type BackupTable,
  type BackupTables,
  diffBackup,
  hashParts,
  joinBackup,
  MAIN_PART,
  splitBackup,
} from "./backup";
import {
  type BackupLink,
  createBackupEngine,
} from "./backup-engine";

function makeRow(table: BackupTable, values: BackupRow): BackupRow {
  const empty = BACKUP_COLUMNS[table].map((column) => [column, null]);
  return { ...Object.fromEntries(empty), ...values };
}

function makeTables(foods: [dateKey: string, name: string][]): BackupTables {
  return {
    app_settings: [{ key: "meal_reminders_v1", value: "{}" }],
    user_profile: [makeRow("user_profile", { id: 1, name: "Uji" })],
    food_logs: foods.map(([dateKey, name], index) =>
      makeRow("food_logs", { id: index + 1, date_key: dateKey, food_name: name })
    ),
    water_logs: [
      makeRow("water_logs", { date_key: "2026-12-01", amount_ml: 500 }),
    ],
    goal_history: [
      makeRow("goal_history", { date_key: "2026-12-01", goal: "gain" }),
    ],
    weight_logs: [],
    barcode_products: [],
  };
}

const DECEMBER = makeTables([
  ["2026-11-30", "Nasi goreng"],
  ["2026-12-01", "Pecel \"lele\" 🐟"],
]);

test("a backup splits food by month and joins back to the same rows", () => {
  const parts = splitBackup(DECEMBER, "hp-1");
  assert.deepEqual(Object.keys(parts).sort(), [
    "food-2026-11",
    "food-2026-12",
    MAIN_PART,
  ]);
  assert.deepEqual(joinBackup(parts), DECEMBER);
});

test("food from unusual dates shares one part, so the rules accept it", () => {
  const tables = makeTables([
    ["2019-05-01", "Soto"],
    ["2040-01-01", "Sate"],
    ["2027-01-01", "Bakso"],
  ]);
  const parts = splitBackup(tables, "hp-1", 2026);
  assert.deepEqual(Object.keys(parts).sort(), [
    "food-2027-01",
    "food-other",
    MAIN_PART,
  ]);
  assert.equal(joinBackup(parts).food_logs.length, 3);
});

test("a missing, changed or newer backup is refused", () => {
  const parts = splitBackup(DECEMBER, "hp-1");
  const { "food-2026-11": _removed, ...missing } = parts;
  assert.throws(() => joinBackup(missing), /tidak lengkap/);
  assert.throws(
    () => joinBackup({ ...parts, "food-2026-12": "[]" }),
    /tidak lengkap/
  );
  const main = JSON.parse(parts[MAIN_PART]);
  assert.throws(
    () =>
      joinBackup({ ...parts, [MAIN_PART]: JSON.stringify({ ...main, schema: 2 }) }),
    /lebih baru/
  );
  assert.throws(() => joinBackup({ [MAIN_PART]: "x" }), /tidak bisa dibaca/);
});

test("diffBackup uploads only changed months and removes emptied ones", () => {
  const saved = hashParts(splitBackup(DECEMBER, "hp-1"));
  assert.equal(diffBackup(splitBackup(DECEMBER, "hp-1"), saved), null);
  const next = splitBackup(
    makeTables([
      ["2026-12-01", "Pecel \"lele\" 🐟"],
      ["2027-01-02", "Soto"],
    ]),
    "hp-1"
  );
  const changes = diffBackup(next, saved);
  assert.deepEqual(changes?.remove, ["food-2026-11"]);
  assert.ok(changes && MAIN_PART in changes.upload);
  assert.ok("food-2027-01" in changes.upload);
});

class Conflict extends Error {}

/** Account that behaves like Firestore for the calls the engine makes. */
function makeAccount() {
  const parts = new Map<string, { payload: string; updateTime: string }>();
  let clock = Date.UTC(2026, 11, 27);
  let dropNextAnswer = false;
  return {
    parts,
    loseNextAnswer: () => {
      dropNextAnswer = true;
    },
    list: async () => [...parts].map(([id, part]) => ({ id, ...part })),
    commit: async (changes: {
      upload: Record<string, string>;
      remove: string[];
      guard?: { id: string; updateTime: string | null };
    }) => {
      const { guard } = changes;
      if (guard && (parts.get(guard.id)?.updateTime ?? null) !== guard.updateTime) {
        throw new Conflict();
      }
      const updateTime = new Date((clock += 1000)).toISOString();
      for (const [id, payload] of Object.entries(changes.upload)) {
        parts.set(id, { payload, updateTime });
      }
      for (const id of changes.remove) parts.delete(id);
      if (dropNextAnswer) {
        dropNextAnswer = false;
        throw new Error("offline");
      }
      return updateTime;
    },
  };
}

function makePhone(
  account: ReturnType<typeof makeAccount>,
  deviceId: string,
  tables: BackupTables
) {
  const phone = { tables, link: null as BackupLink | null };
  const engine = createBackupEngine({
    list: account.list,
    commit: account.commit,
    isConflict: (error) => error instanceof Conflict,
    exportTables: async () => phone.tables,
    importTables: async (next) => {
      phone.tables = next;
    },
    readLink: async () => phone.link,
    writeLink: async (link) => {
      phone.link = link;
    },
    getDeviceId: async () => deviceId,
    now: () => 1,
  });
  return { phone, engine };
}

const NEW_PHONE = makeTables([]);

test("a new phone never overwrites the backup before the user chooses", async () => {
  const account = makeAccount();
  const old = makePhone(account, "lama", DECEMBER);
  await old.engine.link("ega");
  assert.equal(old.phone.link?.linked, true);

  const next = makePhone(account, "baru", NEW_PHONE);
  await next.engine.link("ega");
  assert.equal(next.phone.link?.linked, false);
  assert.equal(await next.engine.backUp(), false);
  assert.ok(await next.engine.find());

  await next.engine.restore();
  assert.deepEqual(next.phone.tables, DECEMBER);
  assert.equal(next.phone.link?.linked, true);
});

test("a phone that fell behind stops instead of overwriting", async () => {
  const account = makeAccount();
  const old = makePhone(account, "lama", DECEMBER);
  await old.engine.link("ega");
  const next = makePhone(account, "baru", NEW_PHONE);
  await next.engine.link("ega");
  await assert.rejects(next.engine.replace(null), Conflict);
  await next.engine.replace(await next.engine.find());
  assert.deepEqual([...account.parts.keys()], [MAIN_PART]);

  old.phone.tables = makeTables([["2026-12-02", "Bakso"]]);
  await assert.rejects(old.engine.backUp(), Conflict);
  assert.equal(old.phone.link?.linked, false);
  assert.deepEqual([...account.parts.keys()], [MAIN_PART]);
});

test("an upload whose answer was lost does not look like another phone", async () => {
  const account = makeAccount();
  const { phone, engine } = makePhone(account, "lama", DECEMBER);
  await engine.link("ega");
  phone.tables = makeTables([["2026-12-02", "Bakso"]]);
  account.loseNextAnswer();
  await assert.rejects(engine.backUp(), /offline/);
  phone.tables = makeTables([["2027-01-03", "Sate"]]);
  assert.equal(await engine.backUp(), true);
  assert.deepEqual([...account.parts.keys()].sort(), ["food-2027-01", MAIN_PART]);
  assert.equal(await engine.backUp(), false);
});
