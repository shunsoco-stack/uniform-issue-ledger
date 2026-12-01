"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { addIssue } from "@/lib/issues";
import type { LedgerData } from "@/lib/types";
import { Icon } from "../icon";
import { newRecordId, useLedger } from "../ledger-provider";
import { Notice, PageHeading, RouteLink, useRouteLocation } from "../ui";
import { DateFields, readIssueFields, SizeField } from "./issue-fields";

function NewIssueForm({
  data,
  today,
  openingRaw,
  initialWearer,
  initialGarment,
}: {
  data: LedgerData;
  today: string;
  openingRaw: string | null;
  initialWearer: string | null;
  initialGarment: string | null;
}) {
  const [baseline] = useState(openingRaw);
  const [wearerId, setWearerId] = useState(initialWearer ?? "");
  const [garmentId, setGarmentId] = useState(initialGarment ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { commit } = useLedger();
  const availableGarments = data.garments.filter((garment) => garment.active);
  const availableWearers = data.wearers.filter((wearer) => !wearer.retired);
  const currentGarment = availableGarments.find((garment) => garment.id === garmentId);
  const currentWearer = availableWearers.find((wearer) => wearer.id === wearerId);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = newRecordId();
    setError(null);
    setPending(true);
    const result = await commit(
      baseline,
      (latest, date) =>
        addIssue(
          latest,
          { ...readIssueFields(form), wearerId, garmentId, spare: form.has("spare") },
          date,
          id,
        ),
      // New records are validated against the latest master and holdings.
      () => true,
    );
    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the offline worker serves document navigations.
    window.location.assign(`/issues/${encodeURIComponent(id)}`);
  }

  return (
    <section className="panel panel-body">
      <h2>貸与内容</h2>
      <Notice message={error} />
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <label className="field">
            <span>着用者</span>
            <select
              name="wearerId"
              value={currentWearer?.id ?? ""}
              onChange={(event) => setWearerId(event.target.value)}
              required
            >
              <option value="">着用者を選択</option>
              {availableWearers.map((wearer) => (
                <option key={wearer.id} value={wearer.id}>
                  {wearer.name} · {wearer.role}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>品目</span>
            <select
              name="garmentId"
              value={currentGarment?.id ?? ""}
              onChange={(event) => setGarmentId(event.target.value)}
              required
            >
              <option value="">品目を選択</option>
              {availableGarments.map((garment) => (
                <option key={garment.id} value={garment.id}>
                  {garment.name}
                </option>
              ))}
            </select>
          </label>
          <SizeField key={currentGarment?.id ?? "none"} sizes={currentGarment?.sizes ?? []} />
          <label className="field">
            <span>数量</span>
            <input name="quantity" type="number" defaultValue={1} min={1} step={1} required />
          </label>
          <DateFields today={today} />
          <label className="field-checkbox field-wide">
            <input name="spare" type="checkbox" />
            予備として貸与する
          </label>
        </div>
        <div className="form-actions">
          <RouteLink href="/issues" className="button button-secondary">
            キャンセル
          </RouteLink>
          <button type="submit" className="button button-primary" disabled={pending}>
            <Icon name="check" />
            {pending ? "保存中…" : "貸与を登録"}
          </button>
        </div>
      </form>
    </section>
  );
}

export function NewIssueScreen() {
  const { snapshot, clock } = useLedger();
  const { query } = useRouteLocation();

  return (
    <>
      <PageHeading
        title="新規貸与"
        description="着用者に渡した品目、サイズ、返却予定を登録します。"
      />
      {snapshot?.data && clock && (
        <NewIssueForm
          data={snapshot.data}
          today={clock.date}
          openingRaw={snapshot.raw}
          initialWearer={query.get("wearer")}
          initialGarment={query.get("garment")}
        />
      )}
      {!snapshot && (
        <p className="empty-state" role="status">
          貸与データを読み込んでいます…
        </p>
      )}
    </>
  );
}
