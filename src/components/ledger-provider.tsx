"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { getJstNow } from "@/lib/dates";
import { createSeed } from "@/lib/seed";
import { commitStorage, readStorage, STORAGE_KEY, withStorageLock } from "@/lib/storage";
import type { LedgerData, Result } from "@/lib/types";

type Guard = (latest: LedgerData, opening: LedgerData) => boolean;
type Update = (data: LedgerData, today: string) => Result<LedgerData>;
type Snapshot = ReturnType<typeof readStorage>;
type Ledger = {
  snapshot: Snapshot | null;
  clock: ReturnType<typeof getJstNow> | null;
  commit: (openingRaw: string | null, update: Update, guard?: Guard) => Promise<Result<LedgerData>>;
};

const LedgerContext = createContext<Ledger | null>(null);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [clock, setClock] = useState<Ledger["clock"]>(null);

  useEffect(() => {
    let mounted = true;
    const tick = () => setClock(getJstNow());
    const refresh = () => {
      void withStorageLock(() => {
        if (!mounted) return;
        try {
          setSnapshot(readStorage(window.localStorage, () => createSeed(new Date())));
        } catch {
          setSnapshot({ data: null, raw: null, error: "ブラウザの保存領域にアクセスできません。" });
        }
        tick();
      }).catch(() => {
        if (mounted) {
          setSnapshot({ data: null, raw: null, error: "保存データを読み込めませんでした。" });
          tick();
        }
      });
    };
    const sync = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) refresh();
    };

    const restorePage = (event: PageTransitionEvent) => {
      if (event.persisted) refresh();
    };

    refresh();
    const timer = window.setInterval(tick, 15_000);
    window.addEventListener("focus", tick);
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", restorePage);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
    }
    return () => {
      mounted = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", restorePage);
    };
  }, []);

  const commit = useCallback<Ledger["commit"]>(async (openingRaw, update, guard) => {
    try {
      return await withStorageLock(() => {
        const { date } = getJstNow();
        const result = commitStorage(
          window.localStorage,
          openingRaw,
          (data) => update(data, date),
          guard,
        );
        if (!result.ok) return result;
        setSnapshot({ ...result.value, error: null });
        return { ok: true, value: result.value.data };
      });
    } catch {
      return {
        ok: false,
        error: "このブラウザに保存できませんでした。保存領域の設定を確認してください。",
      };
    }
  }, []);

  return (
    <LedgerContext.Provider value={{ snapshot, clock, commit }}>{children}</LedgerContext.Provider>
  );
}

export function useLedger() {
  const ledger = useContext(LedgerContext);
  if (!ledger) throw new Error("LedgerProvider is required");
  return ledger;
}

export function sameEntity(before: unknown, latest: unknown) {
  return JSON.stringify(before) === JSON.stringify(latest);
}

export function newRecordId() {
  return crypto.randomUUID();
}
