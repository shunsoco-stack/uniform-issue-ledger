const assert = require("node:assert/strict");

const TODAY = "2026-04-01";

function garment(overrides = {}) {
  return {
    id: "jacket",
    name: "作業上着",
    sizes: ["S", "M", "L"],
    notes: "通年用",
    active: true,
    required: true,
    ...overrides,
  };
}

function wearer(overrides = {}) {
  return { id: "wearer", name: "東（仮名）", role: "作業班", retired: false, ...overrides };
}

function draft(overrides = {}) {
  return {
    wearerId: "wearer",
    garmentId: "jacket",
    size: "M",
    quantity: 1,
    issuedOn: "2026-03-20",
    dueOn: "2026-03-31",
    spare: false,
    ...overrides,
  };
}

function issue(overrides = {}) {
  return {
    ...draft(),
    id: "issue",
    wearerName: "東（仮名）",
    wearerRole: "作業班",
    garmentName: "作業上着",
    status: "active",
    returnedOn: null,
    ...overrides,
  };
}

function ledger(overrides = {}) {
  return {
    version: 1,
    siteName: "（架空）中町オフィス",
    garments: [garment()],
    wearers: [wearer()],
    issues: [],
    ...overrides,
  };
}

function unwrap(result) {
  assert.equal(result.ok, true, result.error);
  return result.value;
}

function expectError(result, pattern) {
  assert.equal(result.ok, false);
  assert.match(result.error, pattern);
}

module.exports = { TODAY, garment, wearer, draft, issue, ledger, unwrap, expectError };
