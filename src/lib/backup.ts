import { isValidDate } from "./dates";
import { normalizeGarmentName } from "./garments";
import type { Garment, Issue, LedgerData, Result, Wearer } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isDate(value: unknown): value is string {
  return typeof value === "string" && isValidDate(value);
}

function isGarment(value: unknown): value is Garment {
  return (
    isRecord(value) &&
    isText(value.id) &&
    isText(value.name) &&
    Array.isArray(value.sizes) &&
    value.sizes.length > 0 &&
    value.sizes.every(isText) &&
    isUnique(value.sizes.map(normalizeGarmentName)) &&
    typeof value.notes === "string" &&
    typeof value.active === "boolean" &&
    typeof value.required === "boolean"
  );
}

function isWearer(value: unknown): value is Wearer {
  return (
    isRecord(value) &&
    isText(value.id) &&
    isText(value.name) &&
    isText(value.role) &&
    typeof value.retired === "boolean"
  );
}

function isIssue(value: unknown): value is Issue {
  if (!isRecord(value) || !isDate(value.issuedOn)) return false;

  return (
    isText(value.id) &&
    isText(value.wearerId) &&
    isText(value.garmentId) &&
    isText(value.wearerName) &&
    isText(value.wearerRole) &&
    isText(value.garmentName) &&
    isText(value.size) &&
    typeof value.quantity === "number" &&
    Number.isSafeInteger(value.quantity) &&
    value.quantity >= 1 &&
    (value.dueOn === null || (isDate(value.dueOn) && value.dueOn >= value.issuedOn)) &&
    typeof value.spare === "boolean" &&
    (value.status === "returned"
      ? isDate(value.returnedOn) && value.returnedOn >= value.issuedOn
      : (value.status === "active" ||
          value.status === "exchange" ||
          value.status === "lost" ||
          value.status === "cancelled") &&
        value.returnedOn === null)
  );
}

function isUnique(values: string[]): boolean {
  return new Set(values).size === values.length;
}

export function validateData(value: unknown): Result<LedgerData> {
  if (!isRecord(value) || value.version !== 1 || !isText(value.siteName)) {
    return { ok: false, error: "サイズ帳の形式またはバージョンが一致しません。" };
  }

  const { garments, wearers, issues } = value;
  if (!Array.isArray(garments) || !garments.every(isGarment)) {
    return { ok: false, error: "品目マスタの名称・サイズ体系・利用状態を確認してください。" };
  }
  if (!Array.isArray(wearers) || !wearers.every(isWearer)) {
    return { ok: false, error: "着用者の名前・所属・在職状態を確認してください。" };
  }
  if (!Array.isArray(issues) || !issues.every(isIssue)) {
    return { ok: false, error: "貸与履歴のサイズ・数量・日付・状態を確認してください。" };
  }

  const garmentIds = new Set(garments.map((garment) => garment.id));
  const wearerIds = new Set(wearers.map((wearer) => wearer.id));
  if (
    garmentIds.size !== garments.length ||
    wearerIds.size !== wearers.length ||
    !isUnique(issues.map((issue) => issue.id))
  ) {
    return { ok: false, error: "同じ識別子を持つ品目・着用者・貸与履歴が重複しています。" };
  }
  if (!isUnique(garments.map((garment) => normalizeGarmentName(garment.name)))) {
    return { ok: false, error: "同じ名称の品目が品目マスタに重複しています。" };
  }

  const outstanding = new Set<string>();
  for (const issue of issues) {
    if (!wearerIds.has(issue.wearerId)) {
      return { ok: false, error: "着用者マスタに登録されていない着用者の貸与履歴があります。" };
    }
    if (issue.status === "returned" || issue.status === "cancelled") continue;

    if (!garmentIds.has(issue.garmentId)) {
      return { ok: false, error: "品目マスタに登録されていない品目の未返却履歴があります。" };
    }
    const issueKey = JSON.stringify([issue.wearerId, issue.garmentId, issue.spare]);
    if (outstanding.has(issueKey)) {
      return { ok: false, error: "同じ着用者と品目に未返却の貸与が重複しています。" };
    }
    outstanding.add(issueKey);
  }

  return { ok: true, value: { version: 1, siteName: value.siteName, garments, wearers, issues } };
}

export function parseStoredData(text: string): Result<LedgerData> {
  try {
    return validateData(JSON.parse(text));
  } catch {
    return { ok: false, error: "JSONとして読み取れません。" };
  }
}

export function importBackup(text: string, today: string): Result<LedgerData> {
  const parsed = parseStoredData(text.replace(/^\uFEFF/u, ""));
  if (!parsed.ok) return parsed;

  const hasFutureHistory = parsed.value.issues.some(
    (issue) => issue.issuedOn > today || (issue.returnedOn !== null && issue.returnedOn > today),
  );
  if (hasFutureHistory) {
    return { ok: false, error: "貸与日または返却日に今日より先の日付が含まれています。" };
  }

  return parsed;
}

export function exportBackup(data: LedgerData): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}
