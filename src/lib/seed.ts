import { addDays, getJstNow } from "./dates";
import type { Garment, Issue, LedgerData, Wearer } from "./types";

export function createSeed(now: Date): LedgerData {
  const { date: today } = getJstNow(now);
  const garments = {
    jacket: {
      id: "jacket",
      name: "作業上着",
      sizes: ["SS", "S", "M", "L", "LL", "3L"],
      notes: "通年用。予備は共用ロッカーの上段に保管。",
      active: true,
      required: true,
    },
    trousers: {
      id: "trousers",
      name: "作業ズボン",
      sizes: ["S", "M", "L", "LL", "3L"],
      notes: "裾上げを済ませてから渡す。",
      active: true,
      required: true,
    },
    shoes: {
      id: "safety-shoes",
      name: "安全靴",
      sizes: [
        "22.5 cm",
        "23.0 cm",
        "23.5 cm",
        "24.0 cm",
        "24.5 cm",
        "25.0 cm",
        "25.5 cm",
        "26.0 cm",
        "26.5 cm",
        "27.0 cm",
        "28.0 cm",
      ],
      notes: "試着は厚手の靴下で行う。",
      active: true,
      required: false,
    },
    cap: {
      id: "cap",
      name: "作業帽",
      sizes: ["フリー", "大きめ"],
      notes: "後ろのベルトで調整可。",
      active: true,
      required: false,
    },
    vest: {
      id: "vest",
      name: "反射ベスト",
      sizes: ["M", "L", "LL"],
      notes: "屋外で誘導を担当する日に使用。",
      active: true,
      required: false,
    },
    winter: {
      id: "winter",
      name: "防寒ブルゾン",
      sizes: ["S", "M", "L", "LL", "3L"],
      notes: "季節貸与。次の勤務が決まり次第、返却日を調整。",
      active: true,
      required: false,
    },
    oldPolo: {
      id: "old-polo",
      name: "旧型ポロシャツ",
      sizes: ["S", "M", "L", "LL"],
      notes: "現行の作業上着へ切り替え済み。",
      active: false,
      required: false,
    },
  } satisfies Record<string, Garment>;
  const wearers = {
    aoi: { id: "aoi", name: "青井", role: "現場・班長", retired: false },
    mizuno: { id: "mizuno", name: "水野", role: "出荷担当", retired: false },
    ohara: { id: "ohara", name: "小原", role: "検品担当", retired: false },
    fujino: { id: "fujino", name: "藤野", role: "現場・短期応援", retired: false },
    sachino: { id: "sachino", name: "幸野", role: "現場・新人", retired: false },
    mori: { id: "mori", name: "森", role: "受付・現場補助", retired: false },
    kawase: { id: "kawase", name: "川瀬", role: "現場・元担当", retired: true },
  } satisfies Record<string, Wearer>;

  const records: Array<{
    number: string;
    wearer: keyof typeof wearers;
    garment: keyof typeof garments;
    size: string;
    issued: number;
    due?: number;
    returned?: number;
    status?: Issue["status"];
    quantity?: number;
    spare?: boolean;
  }> = [
    { number: "01", wearer: "aoi", garment: "jacket", size: "L", issued: -54, quantity: 2 },
    { number: "02", wearer: "aoi", garment: "trousers", size: "LL", issued: -54 },
    { number: "03", wearer: "aoi", garment: "shoes", size: "26.5 cm", issued: -48 },
    { number: "04", wearer: "mizuno", garment: "jacket", size: "M", issued: -32 },
    { number: "05", wearer: "mizuno", garment: "trousers", size: "M", issued: -32, quantity: 2 },
    {
      number: "06",
      wearer: "mizuno",
      garment: "shoes",
      size: "24.5 cm",
      issued: -19,
      status: "exchange",
    },
    { number: "07", wearer: "ohara", garment: "jacket", size: "S", issued: -28 },
    { number: "08", wearer: "ohara", garment: "trousers", size: "S", issued: -28 },
    { number: "09", wearer: "ohara", garment: "cap", size: "フリー", issued: -23 },
    { number: "10", wearer: "fujino", garment: "jacket", size: "LL", issued: -11, due: 8 },
    { number: "11", wearer: "fujino", garment: "vest", size: "LL", issued: -11, due: -3 },
    { number: "12", wearer: "sachino", garment: "jacket", size: "M", issued: 0 },
    {
      number: "13",
      wearer: "mori",
      garment: "winter",
      size: "M",
      issued: -17,
      due: -5,
      returned: -6,
    },
    {
      number: "14",
      wearer: "kawase",
      garment: "jacket",
      size: "L",
      issued: -76,
      due: -9,
    },
    {
      number: "15",
      wearer: "kawase",
      garment: "trousers",
      size: "L",
      issued: -76,
      due: -9,
      returned: -10,
    },
    {
      number: "16",
      wearer: "ohara",
      garment: "oldPolo",
      size: "S",
      issued: -65,
      returned: -12,
    },
    {
      number: "17",
      wearer: "fujino",
      garment: "cap",
      size: "大きめ",
      issued: -11,
      due: 8,
      status: "lost",
    },
    {
      number: "18",
      wearer: "aoi",
      garment: "jacket",
      size: "L",
      issued: -5,
      due: 15,
      spare: true,
    },
  ];
  const issues = records.map((record): Issue => {
    const wearer = wearers[record.wearer];
    const garment = garments[record.garment];
    return {
      id: `issue-${record.number}`,
      wearerId: wearer.id,
      garmentId: garment.id,
      wearerName: wearer.name,
      wearerRole: wearer.role,
      garmentName: garment.name,
      size: record.size,
      quantity: record.quantity ?? 1,
      issuedOn: addDays(today, record.issued),
      dueOn: record.due === undefined ? null : addDays(today, record.due),
      status: record.returned === undefined ? (record.status ?? "active") : "returned",
      returnedOn: record.returned === undefined ? null : addDays(today, record.returned),
      spare: record.spare ?? false,
    };
  });

  return {
    version: 1,
    siteName: "（架空）中町オフィス",
    garments: Object.values(garments),
    wearers: Object.values(wearers),
    issues,
  };
}
