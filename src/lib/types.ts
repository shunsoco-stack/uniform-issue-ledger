export interface Garment {
  id: string;
  name: string;
  sizes: string[];
  notes: string;
  active: boolean;
  required: boolean;
}

export interface Wearer {
  id: string;
  name: string;
  role: string;
  retired: boolean;
}

export type IssueStatus = "active" | "returned" | "exchange" | "lost" | "cancelled";

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  active: "貸与中",
  returned: "返却済み",
  exchange: "サイズ交換待ち",
  lost: "紛失・破損",
  cancelled: "取消済み",
};

export interface IssueDraft {
  wearerId: string;
  garmentId: string;
  size: string;
  quantity: number;
  issuedOn: string;
  dueOn: string | null;
  spare: boolean;
}

export interface Issue extends IssueDraft {
  id: string;
  wearerName: string;
  wearerRole: string;
  garmentName: string;
  status: IssueStatus;
  returnedOn: string | null;
}

export interface LedgerData {
  version: 1;
  siteName: string;
  garments: Garment[];
  wearers: Wearer[];
  issues: Issue[];
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
