"use client";

import { useState } from "react";
import {
  cancelIssue,
  editIssue,
  exchangeIssue,
  isOutstanding,
  isOverdue,
  returnIssue,
  setIssueStatus,
} from "@/lib/issues";
import { ISSUE_STATUS_LABELS, type Issue, type LedgerData } from "@/lib/types";
import { Icon } from "../icon";
import { newRecordId, sameEntity, useLedger } from "../ledger-provider";
import { EditorDialog, Notice, PageHeading, RouteLink, StatusBadge } from "../ui";
import { DateFields, readIssueFields, SizeField } from "./issue-fields";

const titles = {
  return: "返却を記録",
  exchange: "サイズ交換",
  status: "状態を変更",
  edit: "貸与内容を編集",
  cancel: "貸与を取り消す",
} as const;

type Operation = keyof typeof titles;
type Edit = { operation: Operation; openingRaw: string | null; issue: Issue; date: string };

function OperationFields({ edit, sizes }: { edit: Edit; sizes: string[] }) {
  switch (edit.operation) {
    case "return":
      return (
        <label className="field">
          <span>返却日</span>
          <input
            name="returnedOn"
            type="date"
            defaultValue={edit.date}
            min={edit.issue.issuedOn}
            max={edit.date}
            required
          />
        </label>
      );
    case "exchange":
      return (
        <>
          <p>現在の貸与を返却済みにし、新しいサイズで貸与を登録します。</p>
          <div className="form-grid">
            <SizeField sizes={sizes} currentSize={edit.issue.size} />
            <label className="field">
              <span>新しい貸与の数量</span>
              <input
                name="quantity"
                type="number"
                defaultValue={edit.issue.quantity}
                min={1}
                step={1}
                required
              />
            </label>
            <DateFields
              today={edit.date}
              earliest={edit.issue.issuedOn}
              dueOn={edit.issue.dueOn && edit.issue.dueOn >= edit.date ? edit.issue.dueOn : null}
              exchange
            />
          </div>
        </>
      );
    case "edit":
      return (
        <div className="form-grid">
          <label className="field">
            <span>数量</span>
            <input
              name="quantity"
              type="number"
              defaultValue={edit.issue.quantity}
              min={1}
              step={1}
              required
            />
          </label>
          <DateFields
            today={edit.date}
            initialIssuedOn={edit.issue.issuedOn}
            dueOn={edit.issue.dueOn}
          />
        </div>
      );
    case "status":
      return (
        <label className="field">
          <span>変更後の状態</span>
          <select name="nextStatus" defaultValue={edit.issue.status}>
            {(["active", "exchange", "lost"] as const).map((status) => (
              <option key={status} value={status}>
                {ISSUE_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </label>
      );
    case "cancel":
      return (
        <p>
          {edit.issue.wearerName}の「{edit.issue.garmentName}
          」の貸与を取り消します。履歴には取消済みとして残ります。
        </p>
      );
  }
}

export function IssueDetails({
  issue,
  data,
  today,
  raw,
}: {
  issue: Issue;
  data: LedgerData;
  today: string;
  raw: string | null;
}) {
  const { commit } = useLedger();
  const [edit, setEdit] = useState<Edit | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const garment = data.garments.find((item) => item.id === issue.garmentId);
  const open = isOutstanding(issue);
  const canExchange = Boolean(
    garment?.active &&
    garment.sizes.some((size) => size !== issue.size) &&
    data.wearers.some((wearer) => wearer.id === issue.wearerId && !wearer.retired),
  );

  function start(operation: Operation) {
    setNotice(null);
    setEdit({ operation, openingRaw: raw, issue, date: today });
  }

  async function submit(form: FormData) {
    if (!edit) return "操作を開き直してください。";
    const { operation, openingRaw, issue: original } = edit;
    const result = await commit(
      openingRaw,
      (latest, date) => {
        switch (operation) {
          case "return":
            return returnIssue(latest, original.id, String(form.get("returnedOn") ?? ""), date);
          case "exchange":
            return exchangeIssue(latest, original.id, readIssueFields(form), date, newRecordId());
          case "edit":
            return editIssue(latest, original.id, readIssueFields(form), date);
          case "status": {
            const value = form.get("nextStatus");
            if (value !== "active" && value !== "exchange" && value !== "lost") {
              return { ok: false, error: "変更後の状態を選択してください。" };
            }
            return setIssueStatus(latest, original.id, value);
          }
          case "cancel":
            return cancelIssue(latest, original.id);
        }
      },
      (latest) =>
        sameEntity(
          latest.issues.find((item) => item.id === original.id),
          original,
        ),
    );
    if (!result.ok) return result.error;

    const messages: Record<Operation, string> = {
      return: "返却を記録しました。",
      exchange: "元の貸与を返却し、新しいサイズの貸与を登録しました。",
      status: "貸与の状態を変更しました。",
      edit: "貸与内容を更新しました。",
      cancel: "貸与を取り消しました。",
    };
    setNotice(messages[operation]);
    return null;
  }

  return (
    <>
      <PageHeading
        title="貸与の詳細"
        actions={
          <RouteLink href="/issues" className="button button-secondary">
            <Icon name="back" />
            貸与一覧
          </RouteLink>
        }
      />
      <Notice message={notice} success />
      <section className="panel panel-body issue-overview">
        <div className="inline-actions">
          <h2>{issue.garmentName}</h2>
          <div className="status-line">
            <StatusBadge status={issue.status} />
            {isOverdue(issue, today) && <span className="badge badge-danger">期限超過</span>}
          </div>
        </div>
        <dl className="detail-list">
          <div>
            <dt>着用者</dt>
            <dd>{issue.wearerName}</dd>
          </div>
          <div>
            <dt>所属・役割</dt>
            <dd>{issue.wearerRole}</dd>
          </div>
          <div>
            <dt>サイズ</dt>
            <dd>{issue.size}</dd>
          </div>
          <div>
            <dt>数量</dt>
            <dd>
              {issue.quantity}
              {issue.spare && "（予備）"}
            </dd>
          </div>
          <div>
            <dt>貸与日</dt>
            <dd>
              <time dateTime={issue.issuedOn}>{issue.issuedOn}</time>
            </dd>
          </div>
          <div>
            <dt>返却予定</dt>
            <dd>{issue.dueOn ? <time dateTime={issue.dueOn}>{issue.dueOn}</time> : "在職中"}</dd>
          </div>
          <div>
            <dt>返却日</dt>
            <dd>
              {issue.returnedOn ? <time dateTime={issue.returnedOn}>{issue.returnedOn}</time> : "—"}
            </dd>
          </div>
        </dl>
        {open && (
          <div className="form-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => start("cancel")}
            >
              貸与を取り消す
            </button>
            <button type="button" className="button button-secondary" onClick={() => start("edit")}>
              貸与内容を編集
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => start("status")}
            >
              状態を変更
            </button>
            {canExchange && (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => start("exchange")}
              >
                <Icon name="repeat" />
                サイズ交換
              </button>
            )}
            <button type="button" className="button button-primary" onClick={() => start("return")}>
              <Icon name="check" />
              返却を記録
            </button>
          </div>
        )}
      </section>
      {edit && (
        <EditorDialog
          title={titles[edit.operation]}
          close={() => setEdit(null)}
          submit={submit}
          submitLabel={
            edit.operation === "exchange"
              ? "交換を確定"
              : edit.operation === "edit"
                ? "貸与内容を保存"
                : titles[edit.operation]
          }
          danger={edit.operation === "cancel"}
        >
          <OperationFields edit={edit} sizes={garment?.sizes ?? []} />
        </EditorDialog>
      )}
    </>
  );
}
