"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentProps, FormEvent, ReactNode } from "react";
import { ISSUE_STATUS_LABELS } from "@/lib/issues";
import type { IssueStatus } from "@/lib/types";
import { Icon } from "./icon";

const subscribeToLocation = (callback: () => void) => {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
};

const getLocation = () => window.location.pathname + window.location.search;
const getServerLocation = () => null;

export function useRouteLocation() {
  const location = useSyncExternalStore(subscribeToLocation, getLocation, getServerLocation);
  const [pathname, search = ""] = location?.split("?") ?? [""];
  return { pathname, query: new URLSearchParams(search) };
}

export function RouteLink(props: ComponentProps<"a">) {
  // Document navigation also works from a precached page when the network is offline.
  return <a {...props} />;
}

export function PageHeading({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function NewIssueLink() {
  return (
    <RouteLink href="/issues/new" className="button button-primary">
      <Icon name="plus" />
      新規貸与
    </RouteLink>
  );
}

const tones: Record<IssueStatus, string> = {
  active: "success",
  exchange: "warning",
  lost: "danger",
  returned: "neutral",
  cancelled: "neutral",
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  return <span className={`badge badge-${tones[status]}`}>{ISSUE_STATUS_LABELS[status]}</span>;
}

export function Notice({
  message,
  success = false,
}: {
  message?: string | null;
  success?: boolean;
}) {
  if (!message) return null;

  return (
    <p
      className={`notice notice-${success ? "success" : "error"}`}
      role={success ? "status" : "alert"}
    >
      <Icon name={success ? "check" : "warning"} />
      <span>{message}</span>
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="empty-state">{children}</p>;
}

export function EditorDialog({
  title,
  close,
  submit,
  submitLabel,
  children,
  danger = false,
}: {
  title: string;
  close: () => void;
  submit: (form: FormData) => Promise<string | null>;
  submitLabel: string;
  children: ReactNode;
  danger?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    cancel.current?.focus();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setPending(true);
    const message = await submit(form);
    if (message) {
      setPending(false);
      setError(message);
    } else {
      ref.current?.close();
    }
  }

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-label={title}
      onClose={(event) => {
        if (!event.currentTarget.open) close();
      }}
      onCancel={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="dialog-body">
          <h2>{title}</h2>
          <Notice message={error} />
          {children}
        </div>
        <div className="dialog-actions">
          <button
            ref={cancel}
            type="button"
            className="button button-secondary"
            disabled={pending}
            onClick={() => ref.current?.close()}
          >
            キャンセル
          </button>
          <button
            type="submit"
            className={`button ${danger ? "button-danger" : "button-primary"}`}
            disabled={pending}
          >
            {pending ? "処理中…" : submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
