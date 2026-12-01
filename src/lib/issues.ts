import { isValidDate } from "./dates";
import type { Garment, Issue, IssueDraft, IssueStatus, LedgerData, Result, Wearer } from "./types";

export { ISSUE_STATUS_LABELS } from "./types";

type OpenStatus = "active" | "exchange" | "lost";

export interface IssueFilters {
  from?: string;
  to?: string;
  wearerId?: string;
  garmentId?: string;
  size?: string;
  status?: IssueStatus | "";
  overdue?: boolean;
}

type IssueEdit = Pick<IssueDraft, "quantity" | "issuedOn" | "dueOn">;
export type ExchangeDraft = IssueEdit & Pick<IssueDraft, "size">;

export function isOutstanding(issue: Issue): boolean {
  return issue.status === "active" || issue.status === "exchange" || issue.status === "lost";
}

export function isOverdue(issue: Issue, today: string): boolean {
  return isOutstanding(issue) && issue.dueOn !== null && issue.dueOn < today;
}

function issueFieldError(input: IssueEdit, today: string, previousIssuedOn?: string) {
  if (!Number.isSafeInteger(input.quantity) || input.quantity < 1) {
    return "枚数は1以上の整数を入力してください。";
  }
  if (!isValidDate(input.issuedOn)) {
    return "貸与日を正しい日付で入力してください。";
  }
  if (input.issuedOn > today && input.issuedOn !== previousIssuedOn) {
    return "貸与日には今日以前の日付を指定してください。";
  }
  if (input.dueOn !== null && !isValidDate(input.dueOn)) {
    return "返却予定日を正しい日付で入力してください。";
  }
  if (input.dueOn !== null && input.dueOn < input.issuedOn) {
    return "返却予定日は貸与日以降の日付を入力してください。";
  }
  return null;
}

function prepareIssue(
  data: LedgerData,
  input: IssueDraft,
  today: string,
  id: string,
): Result<Issue> {
  const wearer = data.wearers.find((item) => item.id === input.wearerId);
  const garment = data.garments.find((item) => item.id === input.garmentId);

  if (!wearer) {
    return { ok: false, error: "貸与する着用者を選択してください。" };
  }
  if (wearer.retired) {
    return { ok: false, error: "退職した着用者への新規貸与はできません。" };
  }
  if (!garment) {
    return { ok: false, error: "貸与する品目を選択してください。" };
  }
  if (!garment.active) {
    return { ok: false, error: "この品目は利用停止中です。利用中の品目を選択してください。" };
  }
  if (!input.size.trim()) {
    return { ok: false, error: "貸与する品目のサイズを選択してください。" };
  }
  if (!garment.sizes.includes(input.size)) {
    return { ok: false, error: "選択した品目に登録されているサイズを選択してください。" };
  }
  const fieldError = issueFieldError(input, today);
  if (fieldError) return { ok: false, error: fieldError };
  if (!id.trim() || data.issues.some((issue) => issue.id === id)) {
    return { ok: false, error: "貸与番号を発行できませんでした。もう一度お試しください。" };
  }

  return {
    ok: true,
    value: {
      ...input,
      id,
      wearerName: wearer.name,
      wearerRole: wearer.role,
      garmentName: garment.name,
      status: "active",
      returnedOn: null,
    },
  };
}

export function addIssue(
  data: LedgerData,
  input: IssueDraft,
  today: string,
  id: string,
): Result<LedgerData> {
  const prepared = prepareIssue(data, input, today, id);
  if (!prepared.ok) {
    return prepared;
  }

  const outstanding = data.issues.filter(
    (issue) =>
      issue.wearerId === input.wearerId &&
      issue.garmentId === input.garmentId &&
      isOutstanding(issue),
  );
  if (!input.spare && outstanding.length) {
    return {
      ok: false,
      error: "この着用者には同じ品目の未返却があります。一覧から交換または返却を行ってください。",
    };
  }
  if (input.spare && outstanding.some((issue) => issue.spare)) {
    return { ok: false, error: "この品目は予備も貸与中です。先に交換または返却を行ってください。" };
  }
  if (input.spare && outstanding.length === 0) {
    return { ok: false, error: "予備を貸与する前に、この品目の通常貸与を登録してください。" };
  }

  return { ok: true, value: { ...data, issues: [...data.issues, prepared.value] } };
}

function applyIssueChanges(
  data: LedgerData,
  issue: Issue,
  changes: Partial<Issue>,
): Result<LedgerData> {
  return {
    ok: true,
    value: {
      ...data,
      issues: data.issues.map((item) => (item.id === issue.id ? { ...item, ...changes } : item)),
    },
  };
}

export function editIssue(
  data: LedgerData,
  id: string,
  input: IssueEdit,
  today: string,
): Result<LedgerData> {
  const issue = data.issues.find((item) => item.id === id);
  if (!issue || !isOutstanding(issue)) {
    return { ok: false, error: "この貸与の内容は変更できません。最新の状態をご確認ください。" };
  }

  const fieldError = issueFieldError(input, today, issue.issuedOn);
  if (fieldError) return { ok: false, error: fieldError };

  return applyIssueChanges(data, issue, {
    quantity: input.quantity,
    issuedOn: input.issuedOn,
    dueOn: input.dueOn,
  });
}

export function returnIssue(
  data: LedgerData,
  id: string,
  returnedOn: string,
  today: string,
): Result<LedgerData> {
  const issue = data.issues.find((item) => item.id === id);
  if (!issue || !isOutstanding(issue)) {
    return { ok: false, error: "この貸与は返却できません。最新の状態をご確認ください。" };
  }
  if (!isValidDate(returnedOn)) {
    return { ok: false, error: "返却日を正しい日付で入力してください。" };
  }
  if (returnedOn < issue.issuedOn) {
    return { ok: false, error: "返却日は貸与日以降の日付を入力してください。" };
  }
  if (returnedOn > today) {
    return { ok: false, error: "返却日は今日以前の日付を指定してください。" };
  }
  return applyIssueChanges(data, issue, { status: "returned", returnedOn });
}

export function exchangeIssue(
  data: LedgerData,
  id: string,
  input: ExchangeDraft,
  today: string,
  newId: string,
): Result<LedgerData> {
  const issue = data.issues.find((item) => item.id === id);
  if (!issue || !isOutstanding(issue)) {
    return { ok: false, error: "この貸与は交換できません。最新の状態をご確認ください。" };
  }
  if (input.size === issue.size) {
    return { ok: false, error: "現在と異なる交換先のサイズを選択してください。" };
  }

  const prepared = prepareIssue(
    data,
    { ...input, wearerId: issue.wearerId, garmentId: issue.garmentId, spare: issue.spare },
    today,
    newId,
  );
  if (!prepared.ok) {
    return prepared;
  }
  const returned = returnIssue(data, id, input.issuedOn, today);
  if (!returned.ok) {
    return returned;
  }
  return {
    ok: true,
    value: { ...returned.value, issues: [...returned.value.issues, prepared.value] },
  };
}

export function setIssueStatus(
  data: LedgerData,
  id: string,
  status: OpenStatus,
): Result<LedgerData> {
  const issue = data.issues.find((item) => item.id === id);
  if (!issue || !isOutstanding(issue)) {
    return { ok: false, error: "この貸与の状態は変更できません。最新の一覧をご確認ください。" };
  }
  return applyIssueChanges(data, issue, { status });
}

export function cancelIssue(data: LedgerData, id: string): Result<LedgerData> {
  const issue = data.issues.find((item) => item.id === id);
  if (issue?.status === "returned") {
    return { ok: false, error: "返却済みの貸与は取り消せません。" };
  }
  if (!issue || !isOutstanding(issue)) {
    return { ok: false, error: "取り消せる貸与が見つかりません。最新の一覧をご確認ください。" };
  }
  return applyIssueChanges(data, issue, { status: "cancelled" });
}

export function filterIssues(
  data: LedgerData,
  filters: IssueFilters = {},
  today?: string,
): Issue[] {
  return data.issues
    .filter(
      (issue) =>
        (!filters.from || issue.issuedOn >= filters.from) &&
        (!filters.to || issue.issuedOn <= filters.to) &&
        (!filters.wearerId || issue.wearerId === filters.wearerId) &&
        (!filters.garmentId || issue.garmentId === filters.garmentId) &&
        (!filters.size || issue.size === filters.size) &&
        (!filters.status || issue.status === filters.status) &&
        (!filters.overdue || (today !== undefined && isOverdue(issue, today))),
    )
    .reverse()
    .sort((first, second) => second.issuedOn.localeCompare(first.issuedOn));
}

export function getDashboard(data: LedgerData, today: string) {
  const open = filterIssues(data).filter(isOutstanding);
  const required = data.garments.filter((garment) => garment.active && garment.required);
  const current = open.filter((issue) => issue.status !== "lost");
  const retiredIds = new Set(data.wearers.filter((wearer) => wearer.retired).map(({ id }) => id));
  const missing: Array<{ wearer: Wearer; garments: Garment[] }> = [];

  for (const wearer of data.wearers) {
    if (wearer.retired) {
      continue;
    }
    const held = new Set(
      current.filter((issue) => issue.wearerId === wearer.id).map((issue) => issue.garmentId),
    );
    const garments = required.filter((garment) => !held.has(garment.id));
    if (garments.length > 0) {
      missing.push({ wearer, garments });
    }
  }

  return {
    current,
    overdue: open
      .filter((issue) => isOverdue(issue, today))
      .sort((first, second) => (first.dueOn ?? "").localeCompare(second.dueOn ?? "")),
    exchange: open.filter((issue) => issue.status === "exchange"),
    retired: open.filter((issue) => retiredIds.has(issue.wearerId)),
    missing,
  };
}
