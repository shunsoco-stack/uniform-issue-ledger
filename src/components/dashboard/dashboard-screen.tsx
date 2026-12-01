"use client";

import type { ReactNode } from "react";
import { addDays } from "@/lib/dates";
import { getDashboard } from "@/lib/issues";
import type { Issue } from "@/lib/types";
import { Icon, type IconName } from "../icon";
import { useLedger } from "../ledger-provider";
import { EmptyState, NewIssueLink, PageHeading, RouteLink } from "../ui";

function Metric({
  label,
  count,
  tone,
  icon,
  href,
}: {
  label: string;
  count: number;
  tone: string;
  icon: IconName;
  href: string;
}) {
  return (
    <RouteLink href={href} className={`metric-card metric-${tone}`}>
      <span className="metric-icon">
        <Icon name={icon} />
      </span>
      <span className="metric-label">{label}</span>
      <span className="metric-value">
        {count}
        <small>件</small>
      </span>
      <Icon name="arrow" className="metric-arrow" />
    </RouteLink>
  );
}

function Queue({
  id,
  title,
  icon,
  count,
  children,
  empty,
}: {
  id: string;
  title: string;
  icon: IconName;
  count: number;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="panel dashboard-queue" aria-labelledby={`${id}-title`}>
      <div className="panel-header">
        <h2 id={`${id}-title`}>
          <Icon name={icon} />
          {title}
        </h2>
        <span className="badge badge-neutral">{count}件</span>
      </div>
      {count ? <ul className="queue-list">{children}</ul> : <EmptyState>{empty}</EmptyState>}
    </section>
  );
}

function QueueIssue({ issue, label, tone }: { issue: Issue; label: string; tone: string }) {
  return (
    <li>
      <RouteLink className="queue-item" href={`/issues/${encodeURIComponent(issue.id)}`}>
        <span className="queue-main">
          <strong>
            {issue.wearerName}
            <span className="queue-role">{issue.wearerRole}</span>
          </strong>
          <span className="queue-detail">
            {issue.garmentName} <span aria-hidden="true">·</span> {issue.size}
          </span>
        </span>
        <span className="queue-side">
          <span className={`badge badge-${tone}`}>{label}</span>
          <Icon name="chevron" />
        </span>
      </RouteLink>
    </li>
  );
}

export function DashboardScreen() {
  const { snapshot, clock } = useLedger();
  const dashboard = snapshot?.data && clock ? getDashboard(snapshot.data, clock.date) : null;

  return (
    <>
      <PageHeading
        title="今見るべきこと"
        description="返却やサイズ交換など、対応が必要な貸与を確認できます。"
        actions={<NewIssueLink />}
      />
      {!dashboard || !clock ? (
        !snapshot && (
          <p className="empty-state" role="status">
            貸与データを読み込んでいます…
          </p>
        )
      ) : (
        <>
          <div className="metrics-grid" aria-label="貸与状況">
            <Metric
              label="貸与中"
              count={dashboard.current.length}
              tone="green"
              icon="shirt"
              href="/issues?view=current"
            />
            <Metric
              label="返却期限超過"
              count={dashboard.overdue.length}
              tone="red"
              icon="clock"
              href="#overdue"
            />
            <Metric
              label="サイズ交換待ち"
              count={dashboard.exchange.length}
              tone="amber"
              icon="repeat"
              href="#exchange"
            />
            <Metric
              label="退職者の未返却"
              count={dashboard.retired.length}
              tone="slate"
              icon="users"
              href="#retired"
            />
          </div>
          <div className="dashboard-grid">
            <div className="section-stack dashboard-primary">
              <Queue
                id="overdue"
                title="返却期限超過"
                icon="clock"
                count={dashboard.overdue.length}
                empty="返却期限を過ぎた貸与はありません。"
              >
                {dashboard.overdue.map((issue) => (
                  <QueueIssue
                    key={issue.id}
                    issue={issue}
                    tone="danger"
                    label={
                      issue.dueOn === addDays(clock.date, -1) ? "昨日が期限" : `期限 ${issue.dueOn}`
                    }
                  />
                ))}
              </Queue>
              <Queue
                id="exchange"
                title="サイズ交換待ち"
                icon="repeat"
                count={dashboard.exchange.length}
                empty="サイズ交換待ちの貸与はありません。"
              >
                {dashboard.exchange.map((issue) => (
                  <QueueIssue key={issue.id} issue={issue} label="交換待ち" tone="warning" />
                ))}
              </Queue>
            </div>
            <div className="section-stack dashboard-secondary">
              <Queue
                id="retired"
                title="退職者の未返却"
                icon="users"
                count={dashboard.retired.length}
                empty="退職者の未返却はありません。"
              >
                {dashboard.retired.map((issue) => (
                  <QueueIssue key={issue.id} issue={issue} label="未返却" tone="accent" />
                ))}
              </Queue>
              <Queue
                id="missing"
                title="必須品目の不足"
                icon="warning"
                count={dashboard.missing.length}
                empty="在職者の必須品目は揃っています。"
              >
                {dashboard.missing.map(({ wearer, garments }) => (
                  <li key={wearer.id}>
                    <RouteLink
                      className="queue-item"
                      href={`/issues/new?wearer=${encodeURIComponent(wearer.id)}&garment=${encodeURIComponent(garments[0].id)}`}
                    >
                      <span className="queue-main">
                        <strong>
                          {wearer.name}
                          <span className="queue-role">{wearer.role}</span>
                        </strong>
                        <span className="queue-detail">
                          {garments.map((garment) => garment.name).join("、")}
                        </span>
                      </span>
                      <span className="queue-side">
                        <span className="badge badge-warning">{garments.length}品目</span>
                        <Icon name="chevron" />
                      </span>
                    </RouteLink>
                  </li>
                ))}
              </Queue>
            </div>
          </div>
        </>
      )}
    </>
  );
}
