import { isOutstanding } from "./issues";
import type { Garment, LedgerData, Result } from "./types";

export function normalizeGarmentName(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function saveGarment(data: LedgerData, input: Garment): Result<LedgerData> {
  const name = input.name.trim();
  const sizes = input.sizes.map((size) => size.trim());

  if (!input.id.trim() || !name) {
    return { ok: false, error: "品目の名称を入力してください。" };
  }
  if (
    data.garments.some(
      (garment) =>
        garment.id !== input.id &&
        normalizeGarmentName(garment.name) === normalizeGarmentName(name),
    )
  ) {
    return { ok: false, error: "同じ名称の品目が登録されています。別の名称を入力してください。" };
  }
  if (!sizes.length || sizes.some((size) => !size)) {
    return { ok: false, error: "使用するサイズを1つ以上入力してください。" };
  }
  if (new Set(sizes.map(normalizeGarmentName)).size !== sizes.length) {
    return { ok: false, error: "同じサイズが複数あります。重複するサイズを削除してください。" };
  }

  const garment = { ...input, name, sizes, notes: input.notes.trim() };
  const garments = data.garments.some((item) => item.id === garment.id)
    ? data.garments.map((item) => (item.id === garment.id ? garment : item))
    : [...data.garments, garment];
  return { ok: true, value: { ...data, garments } };
}

export function deleteGarment(data: LedgerData, id: string): Result<LedgerData> {
  if (!data.garments.some((garment) => garment.id === id)) {
    return { ok: false, error: "削除する品目が見つかりません。最新の一覧をご確認ください。" };
  }
  if (data.issues.some((issue) => issue.garmentId === id && isOutstanding(issue))) {
    return { ok: false, error: "未返却の貸与が残っています。貸与を返却してから削除してください。" };
  }
  return {
    ok: true,
    value: { ...data, garments: data.garments.filter((garment) => garment.id !== id) },
  };
}
