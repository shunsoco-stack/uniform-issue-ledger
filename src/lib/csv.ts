import { ISSUE_STATUS_LABELS, type Issue } from "./types";

const HEADINGS = [
  "着用者",
  "所属・役割",
  "品目",
  "サイズ",
  "数量",
  "貸与日",
  "返却予定日",
  "状態",
  "返却日",
  "区分",
];

export function csvCell(value: string | number): string {
  const text = String(value);
  const normalized = text.normalize("NFKC");
  const startsWithControl = /^\s*[\t\r\n]/u.test(normalized);
  const startsWithFormula = /^\s*[=+@-]/u.test(normalized);
  const safe = startsWithControl || startsWithFormula ? `'${text}` : text;

  return `"${safe.replaceAll('"', '""')}"`;
}

export function toIssuesCsv(issues: readonly Issue[]): string {
  const rows = issues.map((issue) => [
    issue.wearerName,
    issue.wearerRole,
    issue.garmentName,
    issue.size,
    issue.quantity,
    issue.issuedOn,
    issue.dueOn ?? "在職中",
    ISSUE_STATUS_LABELS[issue.status],
    issue.returnedOn ?? "",
    issue.spare ? "予備" : "通常",
  ]);
  const output = [HEADINGS, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");

  return `\uFEFF${output}\r\n`;
}

export function datedFilename(extension: "csv" | "json", today: string): string {
  return `uniform-issue-ledger_${today}.${extension}`;
}
