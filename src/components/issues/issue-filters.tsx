"use client";

import type { IssueFilters } from "@/lib/issues";
import { ISSUE_STATUS_LABELS } from "@/lib/types";
import type { IssueStatus, LedgerData } from "@/lib/types";

export type HistoryFilter = Omit<IssueFilters, "status"> & {
  status?: IssueStatus | "" | "current";
};

export function IssueFilterFields({
  data,
  filters,
  onChange,
}: {
  data: LedgerData;
  filters: HistoryFilter;
  onChange: (filters: HistoryFilter) => void;
}) {
  const wearers = new Map(data.wearers.map((wearer) => [wearer.id, wearer.name]));
  const garments = new Map(data.garments.map((garment) => [garment.id, garment.name]));
  for (const issue of data.issues) {
    if (!wearers.has(issue.wearerId)) wearers.set(issue.wearerId, issue.wearerName);
    if (!garments.has(issue.garmentId)) garments.set(issue.garmentId, issue.garmentName);
  }
  const sizes = [...new Set(data.issues.map((issue) => issue.size))].sort((a, b) =>
    a.localeCompare(b, "ja", { numeric: true }),
  );

  return (
    <section className="panel panel-body" aria-labelledby="filter-title">
      <div className="inline-actions">
        <h2 id="filter-title">絞り込み</h2>
        <button type="button" className="button button-quiet" onClick={() => onChange({})}>
          条件をクリア
        </button>
      </div>
      <div className="filter-grid">
        <label className="field">
          <span>状態</span>
          <select
            value={filters.overdue ? "overdue" : (filters.status ?? "")}
            onChange={(event) => {
              const next = event.target.value;
              onChange({
                ...filters,
                overdue: next === "overdue",
                status: next === "overdue" ? "" : (next as HistoryFilter["status"]),
              });
            }}
          >
            <option value="">すべての状態</option>
            <option value="current">貸与中・サイズ交換待ち</option>
            <option value="overdue">返却期限超過</option>
            {Object.entries(ISSUE_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>着用者</span>
          <select
            value={filters.wearerId ?? ""}
            onChange={(event) => onChange({ ...filters, wearerId: event.target.value })}
          >
            <option value="">すべての着用者</option>
            {Array.from(wearers, ([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>品目</span>
          <select
            value={filters.garmentId ?? ""}
            onChange={(event) => onChange({ ...filters, garmentId: event.target.value })}
          >
            <option value="">すべての品目</option>
            {Array.from(garments, ([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>サイズ</span>
          <select
            value={filters.size ?? ""}
            onChange={(event) => onChange({ ...filters, size: event.target.value })}
          >
            <option value="">すべてのサイズ</option>
            {sizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>貸与日（開始）</span>
          <input
            type="date"
            value={filters.from ?? ""}
            max={filters.to}
            onChange={(event) => onChange({ ...filters, from: event.target.value })}
          />
        </label>
        <label className="field">
          <span>貸与日（終了）</span>
          <input
            type="date"
            value={filters.to ?? ""}
            min={filters.from}
            onChange={(event) => onChange({ ...filters, to: event.target.value })}
          />
        </label>
      </div>
    </section>
  );
}
