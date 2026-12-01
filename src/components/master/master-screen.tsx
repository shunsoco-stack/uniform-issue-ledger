"use client";

import { useRef, useState } from "react";
import { isOutstanding } from "@/lib/issues";
import type { Garment, Wearer } from "@/lib/types";
import { Icon } from "../icon";
import { useLedger } from "../ledger-provider";
import { EmptyState, Notice, PageHeading, RouteLink, useRouteLocation } from "../ui";
import { GarmentDeleteDialog, GarmentEditor } from "./garment-editor";
import { WearerEditor, WearerRetirementDialog } from "./wearer-editor";

type Operation = (
  | { kind: "garment"; item?: Garment }
  | { kind: "delete"; item: Garment }
  | { kind: "wearer"; item?: Wearer }
  | { kind: "retirement"; item: Wearer }
) & { openingRaw: string | null };

export function MasterScreen() {
  const { snapshot } = useLedger();
  const { query } = useRouteLocation();
  const [operation, setOperation] = useState<Operation | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const focusAfterDelete = useRef(false);
  const data = snapshot?.data;
  const openingRaw = snapshot?.raw ?? null;
  const showWearers = query.get("view") === "wearers";
  const addLabel = showWearers ? "着用者を追加" : "品目を追加";
  const unreturnedByGarment = new Map<string, number>();
  const unreturnedByWearer = new Map<string, number>();

  for (const issue of data?.issues ?? []) {
    if (!isOutstanding(issue)) continue;
    unreturnedByGarment.set(issue.garmentId, (unreturnedByGarment.get(issue.garmentId) ?? 0) + 1);
    unreturnedByWearer.set(issue.wearerId, (unreturnedByWearer.get(issue.wearerId) ?? 0) + 1);
  }

  function open(next: Operation) {
    setNotice(null);
    setOperation(next);
  }

  function close() {
    setOperation(null);
    if (focusAfterDelete.current) {
      addButton.current?.focus();
      focusAfterDelete.current = false;
    }
  }

  return (
    <>
      <PageHeading
        title="品目と着用者"
        description="貸与品のサイズ体系と、着用者の所属・在職状態を管理します。"
        actions={
          data && (
            <button
              ref={addButton}
              type="button"
              className="button button-primary"
              onClick={() => open({ kind: showWearers ? "wearer" : "garment", openingRaw })}
            >
              <Icon name="plus" />
              {addLabel}
            </button>
          )
        }
      />

      <nav className="section-tabs inline-actions" aria-label="品目と着用者の切り替え">
        <RouteLink
          href="/garments"
          className={`button ${showWearers ? "button-secondary" : "button-primary"}`}
          aria-current={showWearers ? undefined : "page"}
        >
          <Icon name="shirt" />
          品目マスタ
        </RouteLink>
        <RouteLink
          href="/garments?view=wearers"
          className={`button ${showWearers ? "button-primary" : "button-secondary"}`}
          aria-current={showWearers ? "page" : undefined}
        >
          <Icon name="users" />
          着用者
        </RouteLink>
      </nav>
      <Notice message={notice} success />

      {!snapshot && (
        <p className="state-panel" role="status">
          サイズ帳を読み込んでいます。
        </p>
      )}
      {data &&
        (showWearers ? (
          <section className="panel" aria-labelledby="wearers-title">
            <header className="panel-header">
              <h2 id="wearers-title">着用者</h2>
              <p>
                在職 {data.wearers.filter((item) => !item.retired).length}人 ／ 全{" "}
                {data.wearers.length}人
              </p>
            </header>
            {data.wearers.length === 0 ? (
              <EmptyState>着用者はまだ登録されていません。</EmptyState>
            ) : (
              <div className="panel-body">
                <div className="master-grid">
                  {data.wearers.map((wearer) => (
                    <WearerCard
                      key={wearer.id}
                      wearer={wearer}
                      unreturned={unreturnedByWearer.get(wearer.id) ?? 0}
                      edit={() => open({ kind: "wearer", item: wearer, openingRaw })}
                      changeStatus={() => open({ kind: "retirement", item: wearer, openingRaw })}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : (
          <section className="panel" aria-labelledby="garments-title">
            <header className="panel-header">
              <h2 id="garments-title">品目マスタ</h2>
              <p>
                利用中 {data.garments.filter((item) => item.active).length}品目 ／ 全{" "}
                {data.garments.length}品目
              </p>
            </header>
            {data.garments.length === 0 ? (
              <EmptyState>品目はまだ登録されていません。</EmptyState>
            ) : (
              <div className="panel-body">
                <div className="master-grid">
                  {data.garments.map((garment) => (
                    <GarmentCard
                      key={garment.id}
                      garment={garment}
                      unreturned={unreturnedByGarment.get(garment.id) ?? 0}
                      edit={() => open({ kind: "garment", item: garment, openingRaw })}
                      remove={() => open({ kind: "delete", item: garment, openingRaw })}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        ))}

      {operation?.kind === "garment" && (
        <GarmentEditor
          garment={operation.item}
          openingRaw={operation.openingRaw}
          close={close}
          onSaved={setNotice}
        />
      )}
      {operation?.kind === "delete" && (
        <GarmentDeleteDialog
          garment={operation.item}
          openingRaw={operation.openingRaw}
          close={close}
          onSaved={(message) => {
            focusAfterDelete.current = true;
            setNotice(message);
          }}
        />
      )}
      {operation?.kind === "wearer" && (
        <WearerEditor
          wearer={operation.item}
          openingRaw={operation.openingRaw}
          close={close}
          onSaved={setNotice}
        />
      )}
      {operation?.kind === "retirement" && (
        <WearerRetirementDialog
          wearer={operation.item}
          openingRaw={operation.openingRaw}
          close={close}
          onSaved={setNotice}
        />
      )}
    </>
  );
}

function GarmentCard({
  garment,
  unreturned,
  edit,
  remove,
}: {
  garment: Garment;
  unreturned: number;
  edit: () => void;
  remove: () => void;
}) {
  return (
    <article className="master-card">
      <h3>{garment.name}</h3>
      <div className="status-line">
        <span className={`badge ${garment.active ? "badge-success" : "badge-neutral"}`}>
          {garment.active ? "利用中" : "利用停止"}
        </span>
        {garment.required && <span className="badge badge-accent">必須品目</span>}
        <span className="badge badge-neutral">未返却 {unreturned}件</span>
      </div>
      <ul className="size-list" aria-label={`${garment.name}のサイズ体系`}>
        {garment.sizes.map((size) => (
          <li key={size}>{size}</li>
        ))}
      </ul>
      {garment.notes && <p className="queue-detail">{garment.notes}</p>}
      <div className="card-actions">
        <button
          type="button"
          className="button button-secondary"
          aria-label={`${garment.name}を編集`}
          onClick={edit}
        >
          編集
        </button>
        <button
          type="button"
          className="button button-quiet"
          aria-label={`${garment.name}を削除`}
          onClick={remove}
        >
          削除
        </button>
      </div>
    </article>
  );
}

function WearerCard({
  wearer,
  unreturned,
  edit,
  changeStatus,
}: {
  wearer: Wearer;
  unreturned: number;
  edit: () => void;
  changeStatus: () => void;
}) {
  const statusLabel = wearer.retired ? "在職に戻す" : "退職扱い";
  return (
    <article className="master-card">
      <div className="queue-main">
        <h3>{wearer.name}</h3>
        <p className="queue-detail">{wearer.role}</p>
      </div>
      <div className="status-line">
        <span className={`badge ${wearer.retired ? "badge-neutral" : "badge-success"}`}>
          {wearer.retired ? "退職" : "在職"}
        </span>
        <span
          className={`badge ${wearer.retired && unreturned ? "badge-danger" : "badge-neutral"}`}
        >
          未返却 {unreturned}件
        </span>
      </div>
      <div className="card-actions">
        <button
          type="button"
          className="button button-secondary"
          aria-label={`${wearer.name}さんを編集`}
          onClick={edit}
        >
          編集
        </button>
        <button
          type="button"
          className="button button-quiet"
          aria-label={`${wearer.name}さんを${statusLabel}`}
          onClick={changeStatus}
        >
          {statusLabel}
        </button>
      </div>
    </article>
  );
}
