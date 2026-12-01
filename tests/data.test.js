const assert = require("node:assert/strict");
const test = require("node:test");
const {
  exportBackup,
  importBackup,
  parseStoredData,
  validateData,
} = require("../src/lib/backup.ts");
const { commitStorage, readStorage, saveStorage, STORAGE_KEY } = require("../src/lib/storage.ts");
const { exchangeIssue, returnIssue } = require("../src/lib/issues.ts");
const { TODAY, garment, issue, ledger, unwrap, expectError } = require("./fixtures.js");

const storedLedger = ledger({ issues: [issue()] });

function fakeStorage(initial = null) {
  let raw = initial;
  const writes = [];

  return {
    getItem(key) {
      assert.equal(key, "uil:v1");
      return raw;
    },
    setItem(key, value) {
      assert.equal(key, "uil:v1");
      writes.push(value);
      raw = value;
    },
    writes,
  };
}

const issueGuard = (latest, opening) =>
  JSON.stringify(latest.issues.find(({ id }) => id === "issue")) ===
  JSON.stringify(opening.issues.find(({ id }) => id === "issue"));

test("uses the versioned localStorage key", () => assert.equal(STORAGE_KEY, "uil:v1"));

test("seeds a store only if the storage key is missing", () => {
  const storage = fakeStorage();
  const snapshot = readStorage(storage, () => storedLedger);
  assert.equal(snapshot.error, null);
  assert.deepEqual(snapshot.data, storedLedger);
  assert.deepEqual(storage.writes, [snapshot.raw]);
  assert.deepEqual(
    readStorage(storage, () => assert.fail("seeded again")),
    snapshot,
  );
});

for (const raw of ["", " ", "{broken", "null", "[]", '{"version":2}']) {
  test(`preserves corrupt localStorage ${JSON.stringify(raw)}`, () => {
    const storage = fakeStorage(raw);
    const snapshot = readStorage(storage, () => assert.fail("seeded over a saved copy"));
    assert.equal(snapshot.data, null);
    assert.equal(snapshot.raw, raw);
    assert.match(snapshot.error, /そのまま保持/);
    assert.deepEqual(storage.writes, []);
  });
}

test("a valid save cannot replace the only corrupted copy", () => {
  const garbage = "{broken";
  const storage = fakeStorage(garbage);
  expectError(saveStorage(storage, garbage, ledger()), /そのまま保持/);
  expectError(
    commitStorage(storage, garbage, () => ({ ok: true, value: ledger() })),
    /そのまま保持/,
  );
  assert.deepEqual(storage.writes, []);
});

test("reports when localStorage is inaccessible", () => {
  const storage = fakeStorage();
  storage.getItem = () => {
    throw new Error("blocked");
  };
  const snapshot = readStorage(storage, () => assert.fail("seed after denied read"));
  assert.equal(snapshot.data, null);
  assert.match(snapshot.error, /保存領域/);
  expectError(
    commitStorage(storage, null, () => assert.fail("mutated denied store")),
    /保存領域/,
  );
});

test("reports a write failure without pretending a save succeeded", () => {
  const storage = fakeStorage();
  storage.setItem = () => {
    throw new Error("full");
  };
  const snapshot = readStorage(storage, ledger);
  assert.equal(snapshot.data, null);
  assert.match(snapshot.error, /保存領域/);
  assert.equal(storage.getItem(STORAGE_KEY), null);
});

test("storage reads coherent issue and return dates after a device clock rollback", () => {
  const date = "2026-02-01";
  const data = ledger({ issues: [issue({ status: "returned", returnedOn: "2026-03-30" })] });
  const raw = JSON.stringify(data);
  const storage = fakeStorage(raw);
  expectError(importBackup(raw, date), /今日より先/);
  assert.deepEqual(readStorage(storage, () => assert.fail("seeded after rollback")).data, data);
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.deepEqual(storage.writes, []);
});

test("an unrelated save preserves already stored records after a device clock rollback", () => {
  const raw = JSON.stringify(storedLedger);
  const storage = fakeStorage(raw);
  const updated = { ...storedLedger, siteName: "（架空）作業所" };
  assert.deepEqual(unwrap(parseStoredData(unwrap(saveStorage(storage, raw, updated)))), updated);
});

test("returns the current serialized snapshot after a direct save", () => {
  const raw = JSON.stringify(storedLedger);
  const storage = fakeStorage(raw);
  const next = { ...storedLedger, siteName: "（架空）作業所" };
  assert.equal(unwrap(saveStorage(storage, raw, next)), storage.getItem(STORAGE_KEY));
});

test("a stale write does not overwrite a newer tab's saved content", () => {
  const original = JSON.stringify(storedLedger);
  const storage = fakeStorage(original);
  const fresh = { ...storedLedger, siteName: "（架空）作業所" };
  const saved = unwrap(saveStorage(storage, original, fresh));
  expectError(saveStorage(storage, original, ledger()), /別のタブ/);
  assert.equal(storage.getItem(STORAGE_KEY), saved);
});

test("a stale exchange form cannot overwrite another tab's return", () => {
  const original = JSON.stringify(storedLedger);
  const storage = fakeStorage(original);
  const updated = unwrap(
    commitStorage(storage, original, (latest) => returnIssue(latest, "issue", TODAY, TODAY)),
  );
  const replacement = { size: "L", issuedOn: TODAY, dueOn: null, quantity: 1 };
  const stale = commitStorage(
    storage,
    original,
    (latest) => exchangeIssue(latest, "issue", replacement, TODAY, "new"),
    issueGuard,
  );
  expectError(stale, /別のタブ/);
  assert.equal(storage.getItem(STORAGE_KEY), updated.raw);
  assert.equal(updated.data.issues[0].status, "returned");
});

test("a guarded issue edit keeps unrelated updates from another tab", () => {
  const original = JSON.stringify(storedLedger);
  const storage = fakeStorage(original);
  const renamed = { ...storedLedger, siteName: "（架空）更新済み作業所" };
  unwrap(saveStorage(storage, original, renamed));
  const saved = unwrap(
    commitStorage(
      storage,
      original,
      (latest) => returnIssue(latest, "issue", TODAY, TODAY),
      issueGuard,
    ),
  );
  assert.equal(saved.data.siteName, renamed.siteName);
  assert.equal(saved.data.issues[0].status, "returned");
});

test("the final pre-save read catches another write during a mutation", () => {
  const raw = JSON.stringify(storedLedger);
  const storage = fakeStorage(raw);
  const winner = JSON.stringify({ ...storedLedger, siteName: "（架空）先に保存" });
  const result = commitStorage(storage, raw, () => {
    storage.setItem(STORAGE_KEY, winner);
    return { ok: true, value: ledger() };
  });
  expectError(result, /別のタブ/);
  assert.equal(storage.getItem(STORAGE_KEY), winner);
});

test("a mutation rejected by domain logic never writes to storage", () => {
  const raw = JSON.stringify(storedLedger);
  const storage = fakeStorage(raw);
  expectError(
    commitStorage(storage, raw, () => ({ ok: false, error: "拒否" })),
    /拒否/,
  );
  assert.deepEqual(storage.writes, []);
});

test("a valid backup round-trips with all master data and history", () => {
  assert.deepEqual(unwrap(importBackup(exportBackup(storedLedger), TODAY)), storedLedger);
});

test("a backup with a UTF-8 BOM can be imported", () => {
  assert.deepEqual(
    unwrap(importBackup(`\uFEFF${exportBackup(storedLedger)}`, TODAY)),
    storedLedger,
  );
});

for (const [label, value, pattern] of [
  ["an unsupported version", { ...storedLedger, version: 2 }, /形式またはバージョン/],
  ["a blank site name", { ...storedLedger, siteName: " " }, /形式またはバージョン/],
  ["no garments array", { ...storedLedger, garments: {} }, /品目マスタ/],
  ["a blank size", ledger({ garments: [garment({ sizes: [""] })] }), /サイズ体系/],
  [
    "duplicate normalized sizes",
    ledger({ garments: [garment({ sizes: ["M", "ｍ"] })] }),
    /サイズ体系/,
  ],
  [
    "a non-boolean wearer state",
    { ...storedLedger, wearers: [{ ...storedLedger.wearers[0], retired: 0 }] },
    /着用者/,
  ],
  ["no issues array", { ...storedLedger, issues: null }, /貸与履歴/],
  ["invalid issue quantity", ledger({ issues: [issue({ quantity: 1.5 })] }), /貸与履歴/],
  [
    "an issue with an impossible date",
    ledger({ issues: [issue({ issuedOn: "2026-02-31" })] }),
    /貸与履歴/,
  ],
  [
    "an issue due before issuance",
    ledger({ issues: [issue({ dueOn: "2026-03-01" })] }),
    /貸与履歴/,
  ],
  [
    "returned history without a return date",
    ledger({ issues: [issue({ status: "returned" })] }),
    /貸与履歴/,
  ],
  [
    "a return before issuance",
    ledger({ issues: [issue({ status: "returned", returnedOn: "2026-03-01" })] }),
    /貸与履歴/,
  ],
  [
    "a pending issue with a return date",
    ledger({ issues: [issue({ returnedOn: TODAY })] }),
    /貸与履歴/,
  ],
  ["duplicate IDs", ledger({ issues: [issue(), issue({ spare: true })] }), /識別子/],
  [
    "duplicate garment names",
    ledger({ garments: [garment(), garment({ id: "different" })] }),
    /名称の品目/,
  ],
  [
    "an unknown wearer reference",
    ledger({ issues: [issue({ wearerId: "unknown" })] }),
    /着用者マスタ/,
  ],
  [
    "an unknown outstanding garment reference",
    ledger({ issues: [issue({ garmentId: "unknown" })] }),
    /品目マスタ/,
  ],
  [
    "duplicate outstanding issues",
    ledger({ issues: [issue(), issue({ id: "other" })] }),
    /未返却の貸与が重複/,
  ],
  [
    "a future issuance",
    ledger({ issues: [issue({ issuedOn: "2026-04-02", dueOn: null })] }),
    /今日より先/,
  ],
  [
    "a future return",
    ledger({ issues: [issue({ status: "returned", returnedOn: "2026-04-02" })] }),
    /今日より先/,
  ],
]) {
  test(`backup rejects ${label}`, () => {
    expectError(importBackup(JSON.stringify(value), TODAY), pattern);
  });
}

test("backup rejects malformed JSON", () => expectError(importBackup("broken", TODAY), /JSON/));

test("a malformed backup leaves the only saved copy intact", () => {
  const raw = JSON.stringify(storedLedger);
  const storage = fakeStorage(raw);
  const result = commitStorage(storage, raw, () => importBackup("broken", TODAY));
  expectError(result, /JSON/);
  assert.deepEqual(storage.writes, []);
});

test("backup permits a date in the future for an upcoming return deadline", () => {
  const value = ledger({ issues: [issue({ dueOn: "2026-07-01" })] });
  assert.deepEqual(unwrap(importBackup(exportBackup(value), TODAY)), value);
});

test("backup permits old size labels and deleted garment references in closed history", () => {
  const value = ledger({
    garments: [],
    issues: [issue({ size: "旧寸法", status: "returned", returnedOn: TODAY })],
  });
  assert.deepEqual(unwrap(importBackup(exportBackup(value), TODAY)), value);
});

test("backup permits one open regular issue plus one open spare", () => {
  const value = ledger({ issues: [issue(), issue({ id: "spare", spare: true })] });
  assert.deepEqual(unwrap(validateData(value)), value);
});

test("backup permits a remaining spare after the primary item was returned", () => {
  const value = ledger({ issues: [issue({ id: "spare", spare: true })] });
  assert.deepEqual(unwrap(validateData(value)), value);
});
