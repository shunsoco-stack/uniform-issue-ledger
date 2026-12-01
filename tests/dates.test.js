const assert = require("node:assert/strict");
const test = require("node:test");
const { getJstNow, isValidDate, addDays } = require("../src/lib/dates.ts");

const clockCases = [
  ["JST 23:59", "2026-04-30T14:59:00Z", "2026-04-30", "23:59"],
  ["JST 00:00 at month end", "2026-04-30T15:00:00Z", "2026-05-01", "00:00"],
  ["JST early morning", "2026-04-30T15:07:59Z", "2026-05-01", "00:07"],
  ["JST new year", "2026-12-31T15:00:00Z", "2027-01-01", "00:00"],
  ["JST noon", "2026-04-01T03:00:00Z", "2026-04-01", "12:00"],
  ["JST leap day", "2024-02-28T15:00:00Z", "2024-02-29", "00:00"],
];

for (const [name, timestamp, date, time] of clockCases) {
  test(name, () => {
    assert.deepEqual(getJstNow(new Date(timestamp)), { date, time });
  });
}

for (const value of ["2024-02-29", "2026-12-31", "0001-01-01", "9999-12-31"]) {
  test(`calendar accepts ${value}`, () => assert.equal(isValidDate(value), true));
}

for (const value of [
  "2026-02-29",
  "2026-04-31",
  "2026-00-01",
  "2026-01-00",
  "2026-13-01",
  "2026-1-01",
  "2026-01-01T00:00:00Z",
  "0000-01-01",
  "",
  null,
  20260401,
]) {
  test(`calendar rejects ${JSON.stringify(value)}`, () => assert.equal(isValidDate(value), false));
}

for (const [date, shift, expected] of [
  ["2026-05-01", -1, "2026-04-30"],
  ["2024-03-01", -1, "2024-02-29"],
  ["2026-03-01", -1, "2026-02-28"],
  ["2026-12-31", 1, "2027-01-01"],
  ["2026-04-01", 0, "2026-04-01"],
]) {
  test(`shifts ${date} by ${shift} days`, () => assert.equal(addDays(date, shift), expected));
}

test("adding days rejects an invalid starting date", () => {
  assert.throws(() => addDays("2026-02-29", 1), RangeError);
});

test("adding days rejects fractional shifts", () => {
  assert.throws(() => addDays("2026-02-28", 1.5), RangeError);
});
