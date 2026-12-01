const assert = require("node:assert/strict");
const test = require("node:test");
const { saveGarment, deleteGarment } = require("../src/lib/garments.ts");
const { saveWearer } = require("../src/lib/wearers.ts");
const { garment, wearer, issue, ledger, unwrap, expectError } = require("./fixtures.js");

test("adds a garment with a distinct size list", () => {
  const shoes = garment({ id: "shoes", name: "安全靴", sizes: ["25.0", "25.5", "26.0"] });
  assert.deepEqual(unwrap(saveGarment(ledger(), shoes)).garments, [garment(), shoes]);
});

test("updates garment fields and trims input", () => {
  const jacket = garment({ name: " 防寒上着 ", notes: " 冬季用 ", sizes: [" L "], active: false });
  const saved = unwrap(saveGarment(ledger(), jacket)).garments;
  assert.deepEqual(saved, [{ ...jacket, name: "防寒上着", notes: "冬季用", sizes: ["L"] }]);
});

test("rejects a blank garment name", () => {
  expectError(saveGarment(ledger(), garment({ name: " 　" })), /名称/);
});

test("rejects exact duplicate garment names", () => {
  expectError(saveGarment(ledger(), garment({ id: "second" })), /同じ名称/);
});

test("rejects full-width and spacing variants of duplicate garment names", () => {
  const initial = ledger({ garments: [garment({ name: "ＵＮＩ　 １" })] });
  expectError(saveGarment(initial, garment({ id: "second", name: "uni 1" })), /同じ名称/);
});

test("rejects a garment without any sizes", () => {
  expectError(saveGarment(ledger(), garment({ sizes: [] })), /サイズ/);
});

test("rejects a blank garment size", () => {
  expectError(saveGarment(ledger(), garment({ sizes: ["S", "　"] })), /サイズ/);
});

test("rejects a duplicate garment size", () => {
  expectError(saveGarment(ledger(), garment({ sizes: ["M", "ｍ"] })), /同じサイズ/);
});

for (const status of ["active", "exchange", "lost"]) {
  test(`deleting a garment blocked by a ${status} issue`, () => {
    const data = ledger({ issues: [issue({ status })] });
    expectError(deleteGarment(data, "jacket"), /未返却/);
  });
}

for (const status of ["returned", "cancelled"]) {
  test(`deleting a garment preserves ${status} history`, () => {
    const historical = issue({ status, returnedOn: status === "returned" ? "2026-03-21" : null });
    const saved = unwrap(deleteGarment(ledger({ issues: [historical] }), "jacket"));
    assert.deepEqual(saved.garments, []);
    assert.deepEqual(saved.issues, [historical]);
  });
}

test("rejects deletion for a missing garment", () => {
  expectError(deleteGarment(ledger(), "missing"), /見つかりません/);
});

test("adds and trims a wearer", () => {
  const input = wearer({ id: "backup", name: " 西 ", role: " 検品班 " });
  const saved = unwrap(saveWearer(ledger(), input));
  assert.deepEqual(saved.wearers[1], { ...input, name: "西", role: "検品班" });
});

test("updates a wearer's retirement status", () => {
  const saved = unwrap(saveWearer(ledger(), wearer({ retired: true })));
  assert.equal(saved.wearers.length, 1);
  assert.equal(saved.wearers[0].retired, true);
});

test("rejects a blank wearer name", () => {
  expectError(saveWearer(ledger(), wearer({ name: "　" })), /仮名/);
});

test("rejects a blank wearer role", () => {
  expectError(saveWearer(ledger(), wearer({ role: " " })), /所属または役割/);
});
