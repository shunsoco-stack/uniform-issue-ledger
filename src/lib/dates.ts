const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function getJstNow(now = new Date()): { date: string; time: string } {
  const timestamp = new Date(now.getTime() + JST_OFFSET_MS).toISOString();
  return { date: timestamp.slice(0, 10), time: timestamp.slice(11, 16) };
}

export function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_PATTERN.test(value) || value.startsWith("0000")) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function addDays(date: string, days: number): string {
  if (!isValidDate(date) || !Number.isInteger(days)) {
    throw new RangeError("有効な日付と日数を指定してください。");
  }

  const shifted = new Date(`${date}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  const result = shifted.toISOString().split("T")[0];
  if (!isValidDate(result)) {
    throw new RangeError("計算結果が日付の範囲を超えています。");
  }

  return result;
}
