const assert = require("node:assert/strict");
const test = require("node:test");
const {
  addIssue,
  editIssue,
  returnIssue,
  exchangeIssue,
  setIssueStatus,
  cancelIssue,
  isOverdue,
  filterIssues,
  getDashboard,
} = require("../src/lib/issues.ts");
const {
  TODAY,
  garment,
  wearer,
  draft,
  issue,
  ledger,
  unwrap,
  expectError,
} = require("./fixtures.js");

const withIssue = (overrides) => ledger({ issues: [issue(overrides)] });

test("issues a garment with snapshots of the master labels", () => {
  const initial = ledger();
  const saved = unwrap(addIssue(initial, draft(), TODAY, "issue"));
  assert.deepEqual(saved.issues, [issue()]);
  assert.deepEqual(initial.issues, []);
});

test("allows an open-ended loan and multiple pieces on that loan", () => {
  const saved = unwrap(addIssue(ledger(), draft({ dueOn: null, quantity: 2 }), TODAY, "issue"));
  assert.equal(saved.issues[0].quantity, 2);
  assert.equal(saved.issues[0].dueOn, null);
});

for (const [name, overrides, pattern] of [
  ["missing wearer", { wearerId: "" }, /着用者/],
  ["missing garment", { garmentId: "" }, /品目/],
  ["missing size", { size: "" }, /サイズを選択/],
  ["invalid size", { size: "XXXL" }, /登録されているサイズ/],
  ["zero quantity", { quantity: 0 }, /枚数/],
  ["fractional quantity", { quantity: 1.5 }, /枚数/],
  ["unsafe quantity", { quantity: Number.MAX_SAFE_INTEGER + 1 }, /枚数/],
  ["invalid issue date", { issuedOn: "2026-02-30" }, /貸与日/],
  ["future issue date", { issuedOn: "2026-04-02", dueOn: null }, /今日以前/],
  ["invalid due date", { dueOn: "2026-11-31" }, /返却予定日/],
  ["due date before issuance", { dueOn: "2026-03-19" }, /貸与日以降/],
]) {
  test(`new issue rejects ${name}`, () => {
    expectError(addIssue(ledger(), draft(overrides), TODAY, "issue"), pattern);
  });
}

test("does not issue a discontinued garment", () => {
  const data = ledger({ garments: [garment({ active: false })] });
  expectError(addIssue(data, draft(), TODAY, "issue"), /利用停止/);
});

test("does not issue to a retired wearer", () => {
  const data = ledger({ wearers: [wearer({ retired: true })] });
  expectError(addIssue(data, draft(), TODAY, "issue"), /退職/);
});

for (const status of ["active", "exchange", "lost"]) {
  test(`blocks double issuance after a ${status} loan`, () => {
    expectError(addIssue(withIssue({ status }), draft(), TODAY, "new"), /交換または返却/);
  });
}

for (const status of ["returned", "cancelled"]) {
  test(`allows a new issue after a ${status} loan`, () => {
    const saved = unwrap(addIssue(withIssue({ status }), draft(), TODAY, "different"));
    assert.equal(saved.issues.length, 2);
  });
}

test("allows one spare alongside a regular issue", () => {
  const saved = unwrap(addIssue(withIssue(), draft({ spare: true }), TODAY, "spare"));
  assert.equal(saved.issues[1].spare, true);
});

test("rejects a second spare", () => {
  const initial = ledger({ issues: [issue(), issue({ id: "spare", spare: true })] });
  expectError(addIssue(initial, draft({ spare: true }), TODAY, "second-spare"), /予備も貸与中/);
});

test("rejects a spare as the first issue", () => {
  expectError(addIssue(ledger(), draft({ spare: true }), TODAY, "spare"), /通常貸与/);
});

test("a remaining spare requires return or exchange before reissuance", () => {
  expectError(addIssue(withIssue({ spare: true }), draft(), TODAY, "new"), /先|交換または返却/);
});

test("rejects a repeated issue ID even after closure", () => {
  expectError(addIssue(withIssue({ status: "cancelled" }), draft(), TODAY, "issue"), /貸与番号/);
});

test("edits loan dates and quantity while keeping the original record and size", () => {
  const initial = withIssue({ status: "exchange" });
  const changes = { quantity: 3, issuedOn: "2026-03-19", dueOn: null };
  const updated = unwrap(editIssue(initial, "issue", { ...changes, size: "S" }, TODAY));
  assert.deepEqual(updated.issues, [issue({ ...changes, status: "exchange" })]);
  assert.deepEqual(initial.issues, [issue({ status: "exchange" })]);
});

test("an existing loan can be edited after retirement and garment discontinuation", () => {
  const initial = ledger({
    garments: [garment({ active: false })],
    wearers: [wearer({ retired: true })],
    issues: [issue()],
  });
  const updated = unwrap(editIssue(initial, "issue", draft({ quantity: 2 }), TODAY));
  assert.equal(updated.issues[0].quantity, 2);
});

for (const [name, changes, pattern] of [
  ["nonpositive quantity", { quantity: 0 }, /枚数/],
  ["invalid issue date", { issuedOn: "2026-02-30" }, /貸与日/],
  ["due date before issuance", { dueOn: "2026-03-19" }, /貸与日以降/],
  ["issue date in the future", { issuedOn: "2026-04-02", dueOn: null }, /今日以前/],
]) {
  test(`rejects editing a loan with ${name}`, () => {
    expectError(editIssue(withIssue(), "issue", draft(changes), TODAY), pattern);
  });
}

test("closed history cannot be edited", () => {
  const initial = withIssue({ status: "returned", returnedOn: TODAY });
  expectError(editIssue(initial, "issue", draft({ quantity: 2 }), TODAY), /変更できません/);
});

test("editing quantity after clock rollback preserves the original issue date", () => {
  const updated = unwrap(editIssue(withIssue(), "issue", draft({ quantity: 2 }), "2026-03-19"));
  assert.equal(updated.issues[0].issuedOn, "2026-03-20");
  assert.equal(updated.issues[0].quantity, 2);
});

test("returns an exchange-waiting loan on the day it was issued", () => {
  const saved = unwrap(
    returnIssue(withIssue({ status: "exchange" }), "issue", "2026-03-20", TODAY),
  );
  assert.deepEqual(saved.issues[0], issue({ status: "returned", returnedOn: "2026-03-20" }));
});

test("allows a recovered lost or damaged item to be recorded as returned", () => {
  const saved = unwrap(returnIssue(withIssue({ status: "lost" }), "issue", TODAY, TODAY));
  assert.equal(saved.issues[0].status, "returned");
});

for (const [name, date, pattern] of [
  ["before issuance", "2026-03-19", /貸与日以降/],
  ["in the future", "2026-04-02", /今日以前/],
  ["impossible date", "2026-04-31", /正しい日付/],
]) {
  test(`rejects a return ${name}`, () => {
    expectError(returnIssue(withIssue(), "issue", date, TODAY), pattern);
  });
}

test("rejects returning a cancelled issue", () => {
  expectError(
    returnIssue(withIssue({ status: "cancelled" }), "issue", TODAY, TODAY),
    /返却できません/,
  );
});

test("cancellation preserves the issue as closed history", () => {
  const initial = withIssue();
  const updated = unwrap(cancelIssue(initial, "issue"));
  assert.deepEqual(updated.issues[0], issue({ status: "cancelled" }));
  assert.equal(initial.issues[0].status, "active");
});

test("returned history cannot be cancelled", () => {
  expectError(
    cancelIssue(withIssue({ status: "returned", returnedOn: TODAY }), "issue"),
    /返却済み/,
  );
});

test("cancelled history cannot be cancelled a second time", () => {
  expectError(cancelIssue(withIssue({ status: "cancelled" }), "issue"), /見つかりません/);
});

test("records the exchange queue and loss as distinct states", () => {
  const waiting = unwrap(setIssueStatus(withIssue(), "issue", "exchange"));
  const lost = unwrap(setIssueStatus(waiting, "issue", "lost"));
  assert.equal(waiting.issues[0].status, "exchange");
  assert.equal(lost.issues[0].status, "lost");
});

test("does not change the status of returned history", () => {
  expectError(setIssueStatus(withIssue({ status: "returned" }), "issue", "lost"), /変更できません/);
});

const replacement = { size: "L", issuedOn: TODAY, dueOn: null, quantity: 1 };

test("exchange returns the previous loan and opens the replacement together", () => {
  const source = withIssue({ status: "exchange", spare: true });
  const updated = unwrap(exchangeIssue(source, "issue", replacement, TODAY, "replacement"));
  assert.equal(updated.issues.length, 2);
  assert.deepEqual(
    updated.issues[0],
    issue({ status: "returned", returnedOn: TODAY, spare: true }),
  );
  assert.deepEqual(updated.issues[1], issue({ ...replacement, id: "replacement", spare: true }));
  assert.equal(source.issues[0].status, "exchange");
});

test("an invalid exchange leaves the old issue outstanding", () => {
  const source = withIssue({ status: "exchange" });
  expectError(exchangeIssue(source, "issue", { ...replacement, size: "" }, TODAY, "new"), /サイズ/);
  assert.equal(source.issues[0].status, "exchange");
});

test("rejects an exchange for the same size", () => {
  expectError(
    exchangeIssue(withIssue(), "issue", { ...replacement, size: "M" }, TODAY, "new"),
    /異なる/,
  );
});

test("rejects an exchange dated before the original issue", () => {
  const input = { ...replacement, issuedOn: "2026-03-19" };
  expectError(exchangeIssue(withIssue(), "issue", input, TODAY, "new"), /貸与日以降/);
});

test("rejects an exchange when the old issue is already returned", () => {
  expectError(
    exchangeIssue(withIssue({ status: "returned" }), "issue", replacement, TODAY, "new"),
    /交換できません/,
  );
});

for (const [name, overrides, overdue] of [
  ["active yesterday", {}, true],
  ["active today", { dueOn: TODAY }, false],
  ["active tomorrow", { dueOn: "2026-04-02" }, false],
  ["open-ended", { dueOn: null }, false],
  ["returned", { status: "returned", returnedOn: TODAY }, false],
  ["cancelled", { status: "cancelled" }, false],
  ["exchange pending", { status: "exchange" }, true],
  ["lost or damaged", { status: "lost" }, true],
]) {
  test(`overdue classification for ${name}`, () => {
    assert.equal(isOverdue(issue(overrides), TODAY), overdue);
  });
}

const older = issue({ id: "older", status: "lost", size: "S" });
const newer = issue({
  id: "newer",
  wearerId: "other",
  garmentId: "shoes",
  issuedOn: TODAY,
  dueOn: null,
  size: "25 cm",
});
const history = ledger({ issues: [newer, older] });

for (const [name, filter, id] of [
  ["issue date start", { from: TODAY }, "newer"],
  ["issue date end", { to: "2026-03-20" }, "older"],
  ["wearer", { wearerId: "other" }, "newer"],
  ["garment", { garmentId: "shoes" }, "newer"],
  ["size", { size: "S" }, "older"],
  ["status", { status: "lost" }, "older"],
  ["overdue", { overdue: true }, "older"],
]) {
  test(`history filters by ${name}`, () => {
    assert.deepEqual(
      filterIssues(history, filter, TODAY).map((item) => item.id),
      [id],
    );
  });
}

test("history puts the most recent issue date first", () => {
  assert.deepEqual(filterIssues(ledger({ issues: [older, newer] })), [newer, older]);
});

const dashboardData = ledger({
  wearers: [wearer(), wearer({ id: "retired", retired: true }), wearer({ id: "new" })],
  garments: [garment(), garment({ id: "old", active: false })],
  issues: [issue({ status: "exchange" }), issue({ id: "retired-old", wearerId: "retired" })],
});

test("dashboard includes an unreturned garment for a retired wearer", () => {
  assert.deepEqual(
    getDashboard(dashboardData, TODAY).retired.map((item) => item.id),
    ["retired-old"],
  );
});

test("dashboard surfaces outstanding size exchanges", () => {
  assert.deepEqual(
    getDashboard(dashboardData, TODAY).exchange.map((item) => item.id),
    ["issue"],
  );
});

test("dashboard shows missing required active garments for working wearers", () => {
  const missing = getDashboard(dashboardData, TODAY).missing;
  assert.deepEqual(
    missing.map((entry) => entry.wearer.id),
    ["new"],
  );
  assert.deepEqual(
    missing[0].garments.map((item) => item.id),
    ["jacket"],
  );
});

test("a lost garment does not satisfy the wearer's required items", () => {
  const dashboard = getDashboard(withIssue({ status: "lost" }), TODAY);
  assert.equal(dashboard.current.length, 0);
  assert.equal(dashboard.missing.length, 1);
});
