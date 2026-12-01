"use client";

import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { exportBackup, importBackup } from "@/lib/backup";
import { datedFilename } from "@/lib/csv";
import { createSeed } from "@/lib/seed";
import type { LedgerData } from "@/lib/types";
import { downloadText } from "./download";
import { Icon } from "./icon";
import { useLedger } from "./ledger-provider";
import { EditorDialog, Notice, PageHeading } from "./ui";

type PendingAction =
  | { kind: "import"; raw: string; filename: string; text: string; preview: LedgerData }
  | { kind: "reset"; raw: string };

type Feedback = { text: string; success?: boolean };

export function BackupScreen() {
  const { snapshot, clock, commit } = useLedger();
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const selection = useRef(0);
  const raw = snapshot?.raw ?? null;
  const data = snapshot?.data ?? null;
  const ready = data !== null && raw !== null && clock !== null;

  function saveFile(recovery = false) {
    if (!clock || raw === null || (!recovery && !data)) return;
    const content = recovery || !data ? raw : exportBackup(data);
    const filename = recovery
      ? `uniform-issue-ledger_保存内容_${clock.date}.txt`
      : datedFilename("json", clock.date);
    const contentType = recovery ? "text/plain;charset=utf-8" : "application/json;charset=utf-8";

    try {
      downloadText(content, filename, contentType);
      setFeedback({ text: "ダウンロードを開始しました。", success: true });
    } catch {
      setFeedback({
        text: "ダウンロードを開始できませんでした。ブラウザの設定を確認してください。",
      });
    }
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || !ready) return;

    const request = ++selection.current;
    setFeedback(null);
    try {
      const text = await file.text();
      if (selection.current !== request) return;

      const preview = importBackup(text, clock.date);
      if (!preview.ok) {
        setFeedback({ text: `「${file.name}」は読み込めません。 ${preview.error}` });
        return;
      }

      setPending({ kind: "import", raw, filename: file.name, text, preview: preview.value });
    } catch {
      if (selection.current === request) {
        setFeedback({ text: `「${file.name}」を開けませんでした。ファイルを選び直してください。` });
      }
    }
  }

  async function confirm() {
    if (!pending) return "バックアップの操作を選び直してください。";
    const result = await commit(pending.raw, (_, today) => {
      if (pending.kind === "import") return importBackup(pending.text, today);
      return { ok: true, value: createSeed(new Date()) };
    });
    if (!result.ok) return result.error;

    setFeedback({
      text:
        pending.kind === "import"
          ? "バックアップを読み込みました。"
          : "既定のデモデータに戻しました。",
      success: true,
    });
    return null;
  }

  return (
    <>
      <PageHeading
        title="バックアップ"
        description="貸与の履歴、品目、着用者をまとめて保管・復元できます。"
      />
      <Notice message={feedback?.text} success={feedback?.success} />
      {snapshot && !data && raw !== null && (
        <section className="panel panel-body">
          <h2>現在の保存内容を退避</h2>
          <p className="muted">読み取れない保存内容を、そのままテキストファイルに書き出せます。</p>
          <button
            type="button"
            className="button button-secondary"
            disabled={!clock}
            onClick={() => saveFile(true)}
          >
            <Icon name="download" />
            保存内容をダウンロード
          </button>
        </section>
      )}
      <div className="settings-grid">
        <section className="panel panel-body">
          <h2>JSONで保管</h2>
          <p className="muted">
            このブラウザの貸与サイズ帳を、日付つきのJSONファイルに保存します。
          </p>
          <button
            type="button"
            className="button button-secondary"
            disabled={!ready}
            onClick={() => saveFile()}
          >
            <Icon name="download" />
            バックアップを書き出す（JSON）
          </button>
        </section>
        <section className="panel panel-body">
          <h2>バックアップから復元</h2>
          <p className="muted">
            読み込んだ内容で、いまの貸与、品目、着用者のデータを置き換えます。
          </p>
          <div className="file-control">
            <input
              id="backup-file"
              className="visually-hidden"
              type="file"
              accept=".json,application/json"
              disabled={!ready}
              onChange={(event) => void chooseFile(event)}
            />
            <label className="file-label button-secondary" htmlFor="backup-file">
              バックアップを読み込む（JSON）
            </label>
          </div>
        </section>
      </div>
      <section className="panel panel-body">
        <h2>既定データに戻す</h2>
        <p className="muted">
          いまのデータを、今日の日本時間を基準にした架空データに置き換えます。
        </p>
        <button
          type="button"
          className="button button-danger"
          disabled={!ready}
          onClick={() => {
            if (!ready) return;
            selection.current++;
            setFeedback(null);
            setPending({ kind: "reset", raw });
          }}
        >
          既定データに戻す
        </button>
      </section>
      {pending && (
        <EditorDialog
          title={
            pending.kind === "import"
              ? "バックアップで置き換えますか？"
              : "既定データに戻しますか？"
          }
          close={() => setPending(null)}
          submit={confirm}
          submitLabel={pending.kind === "import" ? "置き換える" : "既定データに戻す"}
          danger
        >
          <p>
            いまの貸与履歴・品目・着用者が置き換わります。手元に残す場合は、先に書き出してください。
          </p>
          {pending.kind === "import" && (
            <p>
              <strong>{pending.filename}</strong>
              <br />
              貸与 {pending.preview.issues.length}件・品目 {pending.preview.garments.length}
              件・着用者 {pending.preview.wearers.length}人
            </p>
          )}
        </EditorDialog>
      )}
    </>
  );
}
