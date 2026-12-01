"use client";

import { useState } from "react";
import { toIssuesCsv, datedFilename } from "@/lib/csv";
import { filterIssues, isOverdue } from "@/lib/issues";
import type { Issue, LedgerData } from "@/lib/types";
import { downloadText } from "../download";
import { Icon } from "../icon";
import { useLedger } from "../ledger-provider";
import {
  EmptyState,
  NewIssueLink,
  Notice,
  PageHeading,
  RouteLink,
  StatusBadge,
  useRouteLocation,
} from "../ui";
import { IssueDetails } from "./issue-details";
import { IssueFilterFields, type HistoryFilter } from "./issue-filters";

function DateValue({ date }: { date: string }) {
  return <time dateTime={date}>{date}</time>;
}

function HistoryTable({ issues, today }: { issues: Issue[]; today: string }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="貸与履歴の表">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">着用者</th>
            <th scope="col">品目</th>
            <th scope="col">サイズ</th>
            <th scope="col">数量</th>
            <th scope="col">貸与日</th>
            <th scope="col">返却予定</th>
            <th scope="col">返却日</th>
            <th scope="col">状態</th>
            <th scope="col">詳細</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue.id}>
              <th scope="row">
                {issue.wearerName}
                <span className="table-note">{issue.wearerRole}</span>
              </th>
              <td>
                {issue.garmentName}
                {issue.spare && <span className="table-note">予備</span>}
              </td>
              <td>{issue.size}</td>
              <td>{issue.quantity}</td>
              <td>
                <DateValue date={issue.issuedOn} />
              </td>
              <td>{issue.dueOn ? <DateValue date={issue.dueOn} /> : "在職中"}</td>
              <td>{issue.returnedOn ? <DateValue date={issue.returnedOn} /> : "—"}</td>
              <td>
                <div className="table-status">
                  <StatusBadge status={issue.status} />
                  {isOverdue(issue, today) && <span className="badge badge-danger">期限超過</span>}
                </div>
              </td>
              <td>
                <RouteLink
                  className="button button-quiet"
                  href={`/issues/${encodeURIComponent(issue.id)}`}
                  aria-label={`${issue.wearerName}の${issue.garmentName}の詳細`}
                >
                  詳細 <Icon name="chevron" />
                </RouteLink>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function History({
  data,
  today,
  initial,
}: {
  data: LedgerData;
  today: string;
  initial: HistoryFilter;
}) {
  const [filters, setFilters] = useState(initial);
  const current = filters.status === "current";
  const invalidRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const result = invalidRange
    ? []
    : filterIssues(
        data,
        {
          ...filters,
          status: current ? "" : (filters.status as Exclude<HistoryFilter["status"], "current">),
        },
        today,
      );
  const issues = current
    ? result.filter((issue) => issue.status === "active" || issue.status === "exchange")
    : result;

  return (
    <>
      <PageHeading
        title="貸与と履歴"
        description="貸与中の着用品と、返却・サイズ交換の履歴を確認できます。"
        actions={<NewIssueLink />}
      />
      <div className="section-stack">
        <IssueFilterFields data={data} filters={filters} onChange={setFilters} />
        {invalidRange && (
          <Notice message="貸与日の終了は開始と同じ日か、それ以降を指定してください。" />
        )}
        <section className="panel" aria-labelledby="results-title">
          <div className="panel-header">
            <h2 id="results-title">
              貸与一覧 <span className="badge badge-neutral">{issues.length}件</span>
            </h2>
            <button
              type="button"
              className="button button-secondary"
              disabled={invalidRange || !issues.length}
              onClick={() =>
                downloadText(
                  toIssuesCsv(issues),
                  datedFilename("csv", today),
                  "text/csv;charset=utf-8",
                )
              }
            >
              <Icon name="download" />
              CSVを書き出す
            </button>
          </div>
          {issues.length ? (
            <HistoryTable issues={issues} today={today} />
          ) : (
            <EmptyState>表示する貸与がありません。</EmptyState>
          )}
        </section>
      </div>
    </>
  );
}

function issueIdFromPath(pathname: string) {
  const segment = pathname.split("/")[2];
  if (!segment) return null;
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function IssuesScreen() {
  const { snapshot, clock } = useLedger();
  const { pathname, query } = useRouteLocation();
  const issueId = issueIdFromPath(pathname);
  const data = snapshot?.data;

  if (!data || !clock) {
    return (
      <>
        <PageHeading
          title="貸与と履歴"
          description="貸与中の着用品と、返却・サイズ交換の履歴を確認できます。"
          actions={<NewIssueLink />}
        />
        {!snapshot && (
          <p className="empty-state" role="status">
            貸与データを読み込んでいます…
          </p>
        )}
      </>
    );
  }
  if (issueId) {
    const issue = data.issues.find((item) => item.id === issueId);
    if (issue)
      return (
        <IssueDetails
          key={issue.id}
          issue={issue}
          data={data}
          today={clock.date}
          raw={snapshot.raw}
        />
      );
    return (
      <>
        <PageHeading
          title="貸与が見つかりません"
          actions={
            <RouteLink href="/issues" className="button button-secondary">
              <Icon name="back" />
              貸与一覧
            </RouteLink>
          }
        />
        <EmptyState>現在の保存データに該当する貸与がありません。</EmptyState>
      </>
    );
  }
  return (
    <History
      data={data}
      today={clock.date}
      initial={query.get("view") === "current" ? { status: "current" } : {}}
    />
  );
}
