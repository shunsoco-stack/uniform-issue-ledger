"use client";

import { useState } from "react";
import type { ExchangeDraft } from "@/lib/issues";

export function readIssueFields(form: FormData): ExchangeDraft {
  return {
    size: String(form.get("size") ?? ""),
    quantity: Number(form.get("quantity") ?? ""),
    issuedOn: String(form.get("issuedOn") ?? ""),
    dueOn: form.get("dueMode") === "scheduled" ? String(form.get("dueOn") ?? "") : null,
  };
}

export function SizeField({ sizes, currentSize }: { sizes: string[]; currentSize?: string }) {
  return (
    <label className="field">
      <span>{currentSize ? "交換先のサイズ" : "サイズ"}</span>
      <select name="size" required disabled={!sizes.length} defaultValue="">
        <option value="">{sizes.length ? "サイズを選択" : "選択可能なサイズがありません"}</option>
        {sizes
          .filter((size) => size !== currentSize)
          .map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
      </select>
    </label>
  );
}

export function DateFields({
  today,
  dueOn,
  exchange = false,
  earliest,
  initialIssuedOn = today,
}: {
  today: string;
  dueOn?: string | null;
  exchange?: boolean;
  earliest?: string;
  initialIssuedOn?: string;
}) {
  const [scheduled, setScheduled] = useState(Boolean(dueOn));
  const [issuedOn, setIssuedOn] = useState(initialIssuedOn);

  return (
    <>
      <label className="field">
        <span>{exchange ? "交換日" : "貸与日"}</span>
        <input
          type="date"
          name="issuedOn"
          value={issuedOn}
          min={earliest}
          max={today}
          onChange={(event) => setIssuedOn(event.target.value)}
          required
        />
      </label>
      <label className="field">
        <span>返却予定</span>
        <select
          name="dueMode"
          value={scheduled ? "scheduled" : "employment"}
          onChange={(event) => setScheduled(event.target.value === "scheduled")}
        >
          <option value="employment">在職中</option>
          <option value="scheduled">返却予定日を指定</option>
        </select>
      </label>
      {scheduled && (
        <label className="field">
          <span>返却予定日</span>
          <input
            type="date"
            name="dueOn"
            defaultValue={dueOn ?? ""}
            min={issuedOn || earliest}
            required
          />
        </label>
      )}
    </>
  );
}
