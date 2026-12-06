import type { LevelDef } from "./types";

export const LEVELS: readonly LevelDef[] = [
  {
    id: "cold-store",
    caseFile: "CASE 01",
    title: "The Cold Store",
    subtitle: "A short bin count with loud mistakes",
    briefing: "Kirkstall sent up a bin count. Three cells have gone off. The rest of the sheet is honest.",
    timeLimitSec: 90,
    rows: 8,
    subtle: false,
    crossCheck: false,
    kind: "stock",
    errors: ["negative_stock", "duplicate", "postcode_format"],
  },
  {
    id: "van-route",
    caseFile: "CASE 02",
    title: "Van Route 14",
    subtitle: "Dates, towns, and a repeated consignment",
    briefing: "The night van's log is on your desk. Watch the dates, and check each postcode against its town.",
    timeLimitSec: 85,
    rows: 11,
    subtle: false,
    crossCheck: false,
    kind: "delivery",
    errors: ["impossible_date", "date_order", "postcode_mismatch", "duplicate"],
  },
  {
    id: "split-ledger",
    caseFile: "CASE 03",
    title: "The Split Ledger",
    subtitle: "Delivery note beside the invoice",
    briefing:
      "Two sheets, one trip. The delivery note is what left the yard. Quantities and postcodes that disagree are wrong on the invoice. The note can still carry an impossible date.",
    timeLimitSec: 90,
    rows: 8,
    subtle: false,
    crossCheck: true,
    kind: "split",
    errors: ["cross_qty", "cross_postcode", "wrong_vat", "line_total", "impossible_date"],
  },
  {
    id: "quarter-close",
    caseFile: "CASE 04",
    title: "Quarter Close",
    subtitle: "Quieter mistakes in a longer ledger",
    briefing:
      "The purchase ledger is thicker, and the slips are smaller. Multiply, check the VAT rate, and read the codes slowly.",
    timeLimitSec: 80,
    rows: 12,
    subtle: true,
    crossCheck: false,
    kind: "purchase",
    errors: ["sku_typo", "wrong_vat", "line_total", "impossible_date", "postcode_mismatch", "footer_total"],
  },
  {
    id: "night-audit",
    caseFile: "CASE 05",
    title: "The Night Audit",
    subtitle: "Both books, a short clock",
    briefing:
      "Last case of the night. The delivery note still wins on quantity and postcode, and the invoice total has to add up.",
    timeLimitSec: 70,
    rows: 10,
    subtle: true,
    crossCheck: true,
    kind: "split",
    errors: [
      "cross_qty",
      "cross_qty",
      "cross_postcode",
      "wrong_vat",
      "line_total",
      "footer_total",
      "impossible_date",
    ],
  },
];

export function getLevel(id: string): LevelDef {
  const level = LEVELS.find((item) => item.id === id);
  if (!level) throw new Error(`Unknown case ${id}`);
  return level;
}
