const assert = require("node:assert/strict");
const test = require("node:test");
const { csvCell, datedFilename, toIssuesCsv } = require("../src/lib/csv.ts");
const { TODAY, issue } = require("./fixtures.js");

for (const [name, input] of [
  ["equals", "=1+1"],
  ["plus", "+1+1"],
  ["minus", "-1+1"],
  ["at sign", "@SUM(1)"],
  ["leading whitespace", "  =1+1"],
  ["full-width formula", "　＝1+1"],
  ["leading tab", "\tdata"],
  ["leading return", "\rdata"],
  ["leading newline", "\ndata"],
]) {
  test(`CSV protects formula injection via ${name}`, () => {
    assert.equal(csvCell(input), `"'${input}"`);
  });
}

test("CSV escapes literal quotes and commas in a single field", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
});

test("CSV quotes an ordinary multiline field", () => {
  assert.equal(csvCell("先頭\n続き"), '"先頭\n続き"');
});

test("CSV begins with a UTF-8 BOM", () => {
  assert.deepEqual([...Buffer.from(toIssuesCsv([])).subarray(0, 3)], [0xef, 0xbb, 0xbf]);
});

test("CSV separates each row with CRLF and has a Japanese header", () => {
  const rows = toIssuesCsv([issue()]).split("\r\n");
  assert.equal(rows.length, 3);
  assert.match(rows[0], /着用者.*品目.*返却予定日/);
  assert.match(rows[1], /東（仮名）.*作業上着.*貸与中/);
  assert.equal(rows[2], "");
});

test("CSV formats open-ended and spare loans in Japanese", () => {
  const csv = toIssuesCsv([issue({ dueOn: null, spare: true })]);
  assert.match(csv, /在職中.*予備/);
});

test("CSV export applies sanitization to user-entered garment names", () => {
  assert.ok(toIssuesCsv([issue({ garmentName: "=2+2" })]).includes(`"'=2+2"`));
});

for (const extension of ["csv", "json"]) {
  test(`${extension} export has the date in the filename`, () => {
    assert.equal(datedFilename(extension, TODAY), `uniform-issue-ledger_${TODAY}.${extension}`);
  });
}
