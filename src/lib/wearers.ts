import type { LedgerData, Result, Wearer } from "./types";

export function saveWearer(data: LedgerData, input: Wearer): Result<LedgerData> {
  const name = input.name.trim();
  const role = input.role.trim();

  if (!input.id.trim() || !name) {
    return { ok: false, error: "着用者の仮名を入力してください。" };
  }
  if (!role) {
    return { ok: false, error: "所属または役割を入力してください。" };
  }

  const wearer = { ...input, name, role };
  const wearers = data.wearers.some((item) => item.id === wearer.id)
    ? data.wearers.map((item) => (item.id === wearer.id ? wearer : item))
    : [...data.wearers, wearer];
  return { ok: true, value: { ...data, wearers } };
}
