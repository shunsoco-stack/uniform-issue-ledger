import { parseStoredData, validateData } from "./backup";
import type { LedgerData, Result } from "./types";

export const STORAGE_KEY = "uil:v1";

const conflictMessage =
  "この画面を開いた後に別のタブで保存内容が変更されました。最新の内容を読み直してから操作してください。";
const storageError =
  "このブラウザーの保存領域を読み書きできません。ブラウザーの設定を確認してください。";

type StorageAccess = Pick<Storage, "getItem" | "setItem">;
type Snapshot = { data: LedgerData | null; raw: string | null; error: string | null };
type SavedSnapshot = { data: LedgerData; raw: string };
type Change = (latest: LedgerData) => Result<LedgerData>;
type ChangeGuard = (latest: LedgerData, opening: LedgerData) => boolean;

function preserveMessage(error: string): string {
  return `保存データを読み取れません。${error} 保存されている内容はそのまま保持しています。`;
}

export function readStorage(storage: StorageAccess, makeSeed: () => LedgerData): Snapshot {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = parseStoredData(raw);
      return parsed.ok
        ? { data: parsed.value, raw, error: null }
        : { data: null, raw, error: preserveMessage(parsed.error) };
    }

    const data = makeSeed();
    const saved = saveStorage(storage, null, data);
    return saved.ok
      ? { data, raw: saved.value, error: null }
      : { data: null, raw: null, error: saved.error };
  } catch {
    return { data: null, raw: null, error: storageError };
  }
}

export function saveStorage(
  storage: StorageAccess,
  openingRaw: string | null,
  data: LedgerData,
): Result<string> {
  const validated = validateData(data);
  if (!validated.ok) return validated;

  try {
    const latestRaw = storage.getItem(STORAGE_KEY);
    if (latestRaw !== null) {
      const parsed = parseStoredData(latestRaw);
      if (!parsed.ok) return { ok: false, error: preserveMessage(parsed.error) };
    }
    if (latestRaw !== openingRaw) return { ok: false, error: conflictMessage };

    const raw = JSON.stringify(validated.value);
    storage.setItem(STORAGE_KEY, raw);
    return { ok: true, value: raw };
  } catch {
    return { ok: false, error: storageError };
  }
}

export function commitStorage(
  storage: StorageAccess,
  openingRaw: string | null,
  update: Change,
  guard?: ChangeGuard,
): Result<SavedSnapshot> {
  let latestRaw: string | null;
  try {
    latestRaw = storage.getItem(STORAGE_KEY);
  } catch {
    return { ok: false, error: storageError };
  }

  if (latestRaw === null) return { ok: false, error: conflictMessage };
  const latest = parseStoredData(latestRaw);
  if (!latest.ok) return { ok: false, error: preserveMessage(latest.error) };

  if (latestRaw !== openingRaw) {
    if (!guard || openingRaw === null) return { ok: false, error: conflictMessage };
    const opening = parseStoredData(openingRaw);
    if (!opening.ok || !guard(latest.value, opening.value)) {
      return { ok: false, error: conflictMessage };
    }
  }

  const updated = update(latest.value);
  if (!updated.ok) return updated;

  const saved = saveStorage(storage, latestRaw, updated.value);
  if (!saved.ok) return saved;
  return { ok: true, value: { data: updated.value, raw: saved.value } };
}

export async function withStorageLock<T>(action: () => T): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request(STORAGE_KEY, action);
  }

  return action();
}
