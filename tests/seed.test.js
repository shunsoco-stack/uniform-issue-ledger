const assert = require("node:assert/strict");
const test = require("node:test");
const { addDays, getJstNow } = require("../src/lib/dates.ts");
const { getDashboard } = require("../src/lib/issues.ts");
const { createSeed } = require("../src/lib/seed.ts");
const { validateData } = require("../src/lib/backup.ts");

const dates = [
  ["midnight", new Date("2026-04-30T15:07:00Z")],
  ["month end", new Date("2026-04-30T14:50:00Z")],
  ["leap day", new Date("2024-02-28T15:05:00Z")],
];

for (const [label, now] of dates) {
  const today = getJstNow(now).date;
  const data = createSeed(now);
  const dashboard = getDashboard(data, today);

  test(`seed is structurally valid at ${label}`, () => {
    assert.equal(validateData(data).ok, true);
    assert.equal(data.siteName, "（架空）中町オフィス");
  });

  test(`seed includes varied dashboard work at ${label}`, () => {
    assert.ok(dashboard.current.length >= 5);
    assert.ok(dashboard.overdue.length >= 1);
    assert.ok(dashboard.exchange.length >= 1);
    assert.ok(dashboard.retired.length >= 1);
    assert.ok(dashboard.missing.length >= 1);
  });

  test(`seed includes diverse past issue dates at ${label}`, () => {
    assert.ok(new Set(data.issues.map((item) => item.issuedOn)).size >= 6);
    assert.ok(data.issues.some((item) => item.issuedOn === today));
    assert.ok(data.issues.some((item) => item.issuedOn <= addDays(today, -7)));
    assert.ok(data.issues.some((item) => item.returnedOn && item.returnedOn <= addDays(today, -2)));
  });
}

const data = createSeed(dates[0][1]);

test("seed has reusable fictional master data, including a discontinued garment", () => {
  assert.ok(data.wearers.length >= 6);
  assert.ok(data.garments.length >= 5 && data.garments.length <= 8);
  assert.equal(data.garments.filter((item) => !item.active).length, 1);
  assert.ok(data.garments.some((item) => item.name === "安全靴"));
});

test("seed varies roles, sizes, quantities, and types of return arrangements", () => {
  assert.ok(new Set(data.wearers.map((item) => item.role)).size >= 5);
  assert.ok(new Set(data.issues.map((item) => item.size)).size >= 5);
  assert.ok(data.issues.some((item) => item.quantity > 1));
  assert.ok(data.issues.some((item) => item.dueOn === null));
  assert.ok(data.issues.some((item) => item.dueOn > "2026-05-01"));
});

test("seed issue, due, and returned dates move with the Japanese calendar", () => {
  const next = createSeed(new Date("2026-05-01T15:07:00Z"));
  const shift = (date) => (date === null ? null : addDays(date, 1));
  const shiftedDates = data.issues.map((item) => ({
    ...item,
    issuedOn: shift(item.issuedOn),
    dueOn: shift(item.dueOn),
    returnedOn: shift(item.returnedOn),
  }));
  assert.deepEqual(next.issues, shiftedDates);
});
