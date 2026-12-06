import { auditSheets, findingSignature } from "./audit";
import {
  CUSTOMERS,
  DEPOTS,
  SKU_CODES,
  SKUS,
  SUPPLIERS,
  TOWNS,
  townByName,
  type Sku,
} from "./catalog";
import { DELIVERY_COLUMNS, INVOICE_COLUMNS, PURCHASE_COLUMNS, STOCK_COLUMNS } from "./columns";
import { formatUkDate, parseUkDate, shiftDate, type UkDate } from "./dates";
import { formatPence, parseIntStrict, parsePence, vatPence } from "./money";
import { intBetween, mulberry32, pick, shuffle, type Rng } from "./rng";
import { classifySku } from "./sku";
import type { CaseError, CellRef, ErrorType, LevelDef, Round, Sheet, SheetKind } from "./types";
import { cellKey } from "./types";

const BAD_POSTCODES = ["BANANA", "123 456", "LS1 4D", "NO CODE", "99ZZ"] as const;
const LOUD_DATES = ["31/02/2024", "31/02/2025", "32/01/2024", "00/03/2024"] as const;
const QUIET_DATES = ["29/02/2025", "31/04/2024", "31/06/2025", "31/09/2024", "31/11/2024"] as const;

const LOOKALIKE: Record<string, readonly string[]> = {
  "0": ["O"],
  "1": ["I"],
  "5": ["S"],
  "8": ["B"],
  O: ["0"],
  I: ["1"],
  S: ["5"],
  B: ["8"],
};

interface Planned {
  type: ErrorType;
  cells: CellRef[];
}

export function buildCleanSheets(level: LevelDef, seed: number): Sheet[] {
  return buildSheets(level, mulberry32(seed >>> 0));
}

export function generateRound(level: LevelDef, seed: number): Round {
  let last = "no attempt";
  for (let attempt = 0; attempt < 40; attempt++) {
    const rng = mulberry32((seed + attempt * 0x9e3779b1) >>> 0);
    try {
      const sheets = buildSheets(level, rng);
      const clean = auditSheets(sheets, { crossCheck: level.crossCheck });
      if (clean.length) {
        last = `clean ${clean.map((error) => error.type).join(",")}`;
        continue;
      }
      const plan = injectErrors(sheets, level, rng);
      if (!plan) {
        last = "inject found no safe cell";
        continue;
      }
      const errors = auditSheets(sheets, { crossCheck: level.crossCheck });
      if (!samePlan(errors, plan)) {
        last = `wanted ${plan.map((item) => item.type).join(",")} got ${errors.map((error) => error.type).join(",")}`;
        continue;
      }
      if (overlaps(errors)) {
        last = "overlapping cells";
        continue;
      }
      return {
        seed,
        levelId: level.id,
        title: level.title,
        caseNo: `FILE ${((seed >>> 0) % 9000) + 1000}`,
        briefing: level.briefing,
        timeLimitSec: level.timeLimitSec,
        sheets,
        errors,
        crossCheck: level.crossCheck,
      };
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
  }
  throw new Error(`Could not build ${level.id} from seed ${seed} (${last})`);
}

function buildSheets(level: LevelDef, rng: Rng): Sheet[] {
  if (level.kind === "stock") return [buildStock(level.rows, rng)];
  if (level.kind === "delivery") return [buildDelivery(level.rows, rng)];
  if (level.kind === "purchase") return [buildPurchase(level.rows, rng)];
  return buildSplit(level.rows, rng);
}

function buildStock(count: number, rng: Rng): Sheet {
  const skus = shuffle(rng, SKUS).slice(0, count);
  const towns = shuffle(rng, TOWNS);
  const rows = skus.map((sku, index) => {
    const town = towns[index % towns.length];
    return {
      sku: sku.code,
      description: sku.name,
      depot: pick(rng, DEPOTS),
      town: town.name,
      postcode: pick(rng, town.postcodes),
      onHand: String(intBetween(rng, 4, 40)),
    };
  });
  return {
    id: "stock",
    title: "Bin count",
    ribbon: "Cold store",
    kind: "stock",
    columns: STOCK_COLUMNS,
    rows,
    uniqueKey: "sku",
  };
}

function buildDelivery(count: number, rng: Rng): Sheet {
  return {
    id: "delivery",
    title: "Van route log",
    ribbon: "Yard copy",
    kind: "delivery",
    columns: DELIVERY_COLUMNS,
    rows: makeDeliveries(count, rng),
    uniqueKey: "ref",
  };
}

function makeDeliveries(count: number, rng: Rng): Record<string, string>[] {
  const skus = shuffle(rng, SKUS).slice(0, count);
  const towns = shuffle(rng, TOWNS);
  const customers = shuffle(rng, CUSTOMERS);
  const refs = uniqueNumbers(rng, count, 1000, 9999, "CN-");
  return skus.map((sku, index) => {
    const town = towns[index % towns.length];
    const ordered = randomOrder(rng);
    const delivered = shiftDate(ordered, intBetween(rng, 1, 12));
    return {
      ref: refs[index],
      customer: customers[index % customers.length],
      town: town.name,
      postcode: pick(rng, town.postcodes),
      sku: sku.code,
      description: sku.name,
      qty: String(intBetween(rng, 2, 16)),
      ordered: formatUkDate(ordered),
      delivered: formatUkDate(delivered),
    };
  });
}

function buildPurchase(count: number, rng: Rng): Sheet {
  const skus = shuffle(rng, SKUS).slice(0, count);
  const towns = shuffle(rng, TOWNS);
  const suppliers = shuffle(rng, SUPPLIERS);
  const ids = uniqueNumbers(rng, count, 10000, 99999, "PO-");
  const rows = skus.map((sku, index) => lineRow(rng, sku, towns[index % towns.length], suppliers[index % suppliers.length], ids[index], "lineId"));
  const sheet: Sheet = {
    id: "purchase",
    title: "Purchase ledger",
    ribbon: "Quarter close",
    kind: "purchase",
    columns: PURCHASE_COLUMNS,
    rows,
    uniqueKey: "lineId",
  };
  setFooter(sheet, sumGross(sheet));
  return sheet;
}

function lineRow(
  rng: Rng,
  sku: Sku,
  town: (typeof TOWNS)[number],
  party: string,
  id: string,
  idKey: "lineId" | "ref",
): Record<string, string> {
  const ordered = randomOrder(rng);
  const expected = shiftDate(ordered, intBetween(rng, 2, 14));
  const row: Record<string, string> = {
    [idKey]: id,
    supplier: party,
    town: town.name,
    postcode: pick(rng, town.postcodes),
    sku: sku.code,
    description: sku.name,
    ordered: formatUkDate(ordered),
    expected: formatUkDate(expected),
  };
  applyMoney(row, intBetween(rng, 2, 14), sku.price);
  return row;
}

function buildSplit(count: number, rng: Rng): Sheet[] {
  const skus = shuffle(rng, SKUS).slice(0, count);
  const towns = shuffle(rng, TOWNS);
  const customers = shuffle(rng, CUSTOMERS);
  const refs = uniqueNumbers(rng, count, 1000, 9999, "CN-");
  const deliveryRows: Record<string, string>[] = [];
  const invoiceRows: Record<string, string>[] = [];
  skus.forEach((sku, index) => {
    const town = towns[index % towns.length];
    const postcode = pick(rng, town.postcodes);
    const customer = customers[index % customers.length];
    const qty = intBetween(rng, 2, 12);
    const ordered = randomOrder(rng);
    const delivered = shiftDate(ordered, intBetween(rng, 1, 10));
    deliveryRows.push({
      ref: refs[index],
      customer,
      town: town.name,
      postcode,
      sku: sku.code,
      description: sku.name,
      qty: String(qty),
      ordered: formatUkDate(ordered),
      delivered: formatUkDate(delivered),
    });
    const invoice: Record<string, string> = {
      ref: refs[index],
      customer,
      town: town.name,
      postcode,
      sku: sku.code,
      description: sku.name,
    };
    applyMoney(invoice, qty, sku.price);
    invoiceRows.push(invoice);
  });
  const delivery: Sheet = {
    id: "delivery",
    title: "Delivery note",
    ribbon: "Yard copy",
    kind: "delivery",
    columns: DELIVERY_COLUMNS,
    rows: deliveryRows,
    uniqueKey: "ref",
  };
  const invoice: Sheet = {
    id: "invoice",
    title: "Sales invoice",
    ribbon: "Client copy",
    kind: "invoice",
    columns: INVOICE_COLUMNS,
    rows: invoiceRows,
    uniqueKey: "ref",
  };
  setFooter(invoice, sumGross(invoice));
  return [delivery, invoice];
}

function injectErrors(sheets: Sheet[], level: LevelDef, rng: Rng): Planned[] | null {
  const used = new Map(sheets.map((sheet) => [sheet.id, new Set<number>()]));
  const types = [
    ...level.errors.filter((type) => type !== "footer_total"),
    ...level.errors.filter((type) => type === "footer_total"),
  ];
  const plan: Planned[] = [];
  for (const type of types) {
    const step = applyOne(type, level, sheets, used, rng);
    if (!step) return null;
    plan.push(step);
  }
  return plan;
}

function applyOne(
  type: ErrorType,
  level: LevelDef,
  sheets: Sheet[],
  used: Map<string, Set<number>>,
  rng: Rng,
): Planned | null {
  switch (type) {
    case "duplicate":
      return injectDuplicate(sheets[0], used, rng);
    case "negative_stock":
      return injectNegative(sheets[0], used, rng, level.subtle);
    case "postcode_format":
      return injectBadPostcode(sheets[0], used, rng);
    case "postcode_mismatch":
      return injectMismatch(sheets[0], used, rng);
    case "impossible_date":
      return injectImpossibleDate(level, sheets, used, rng);
    case "date_order":
      return injectDateOrder(sheets[0], used, rng);
    case "line_total":
      return injectLineTotal(level, sheets, used, rng);
    case "wrong_vat":
      return injectVat(level, sheets, used, rng);
    case "sku_typo":
      return injectSku(moneySheet(level, sheets), used, rng, level.subtle);
    case "footer_total":
      return injectFooter(moneySheet(level, sheets), level.subtle);
    case "cross_qty":
      return injectCrossQty(sheets, used, rng, level.subtle);
    case "cross_postcode":
      return injectCrossPostcode(sheets, used, rng);
    default:
      return null;
  }
}

function injectDuplicate(sheet: Sheet, used: Map<string, Set<number>>, rng: Rng): Planned | null {
  const key = sheet.uniqueKey;
  if (!key) return null;
  const first = take(sheet, used, rng);
  const second = take(sheet, used, rng);
  if (first === null || second === null) return null;
  sheet.rows[second][key] = sheet.rows[first][key];
  return {
    type: "duplicate",
    cells: [first, second].map((row) => ({ sheetId: sheet.id, row, col: key })),
  };
}

function injectNegative(sheet: Sheet, used: Map<string, Set<number>>, rng: Rng, subtle: boolean): Planned | null {
  const index = take(sheet, used, rng);
  if (index === null) return null;
  sheet.rows[index].onHand = String(subtle ? -1 : -intBetween(rng, 4, 8));
  return { type: "negative_stock", cells: [{ sheetId: sheet.id, row: index, col: "onHand" }] };
}

function injectBadPostcode(sheet: Sheet, used: Map<string, Set<number>>, rng: Rng): Planned | null {
  const index = take(sheet, used, rng);
  if (index === null) return null;
  sheet.rows[index].postcode = pick(rng, BAD_POSTCODES);
  return { type: "postcode_format", cells: [{ sheetId: sheet.id, row: index, col: "postcode" }] };
}

function injectMismatch(sheet: Sheet, used: Map<string, Set<number>>, rng: Rng): Planned | null {
  const index = take(sheet, used, rng);
  if (index === null) return null;
  const town = townByName(sheet.rows[index].town);
  if (!town) return null;
  const others = TOWNS.filter((item) => item.prefix !== town.prefix);
  sheet.rows[index].postcode = pick(rng, pick(rng, others).postcodes);
  return { type: "postcode_mismatch", cells: [{ sheetId: sheet.id, row: index, col: "postcode" }] };
}

function injectImpossibleDate(
  level: LevelDef,
  sheets: Sheet[],
  used: Map<string, Set<number>>,
  rng: Rng,
): Planned | null {
  const located = level.kind === "split" ? takeDelivery(sheets, used, rng) : { sheet: sheets[0], index: take(sheets[0], used, rng) };
  if (located.index === null) return null;
  const col = dateColumn(located.sheet);
  located.sheet.rows[located.index][col] = pick(rng, level.subtle ? QUIET_DATES : LOUD_DATES);
  return {
    type: "impossible_date",
    cells: [{ sheetId: located.sheet.id, row: located.index, col }],
  };
}

function injectDateOrder(sheet: Sheet, used: Map<string, Set<number>>, rng: Rng): Planned | null {
  const index = take(sheet, used, rng);
  if (index === null) return null;
  const ordered = parseUkDate(sheet.rows[index].ordered ?? "");
  if (!ordered) return null;
  const col = dateColumn(sheet);
  sheet.rows[index][col] = formatUkDate(shiftDate(ordered, -intBetween(rng, 3, 10)));
  return { type: "date_order", cells: [{ sheetId: sheet.id, row: index, col }] };
}

function injectLineTotal(
  level: LevelDef,
  sheets: Sheet[],
  used: Map<string, Set<number>>,
  rng: Rng,
): Planned | null {
  const sheet = moneySheet(level, sheets);
  const index = takeMoneyRow(level, sheets, sheet, used, rng);
  if (index === null) return null;
  const row = sheet.rows[index];
  const net = parsePence(row.net);
  if (net === null) return null;
  const next = net + (level.subtle ? 40 : 500);
  const vat = vatPence(next);
  row.net = formatPence(next);
  row.vat = formatPence(vat);
  row.gross = formatPence(next + vat);
  setFooter(sheet, sumGross(sheet));
  return { type: "line_total", cells: [{ sheetId: sheet.id, row: index, col: "net" }] };
}

function injectVat(
  level: LevelDef,
  sheets: Sheet[],
  used: Map<string, Set<number>>,
  rng: Rng,
): Planned | null {
  const sheet = moneySheet(level, sheets);
  const index = takeMoneyRow(level, sheets, sheet, used, rng);
  if (index === null) return null;
  const row = sheet.rows[index];
  const net = parsePence(row.net);
  if (net === null) return null;
  const correct = vatPence(net);
  let vat = level.subtle ? correct + 1 : vatPence(net, 5);
  if (vat === correct) vat = correct + 1;
  row.vat = formatPence(vat);
  row.gross = formatPence(net + vat);
  setFooter(sheet, sumGross(sheet));
  return { type: "wrong_vat", cells: [{ sheetId: sheet.id, row: index, col: "vat" }] };
}

function injectSku(sheet: Sheet, used: Map<string, Set<number>>, rng: Rng, subtle: boolean): Planned | null {
  const index = take(sheet, used, rng);
  if (index === null) return null;
  const taken = new Set(sheet.rows.map((row) => row.sku));
  const next = nearMiss(sheet.rows[index].sku, taken, rng, subtle);
  if (!next) return null;
  sheet.rows[index].sku = next;
  return { type: "sku_typo", cells: [{ sheetId: sheet.id, row: index, col: "sku" }] };
}

function injectFooter(sheet: Sheet, subtle: boolean): Planned | null {
  if (!sheet.footer) return null;
  const sum = sumGross(sheet);
  sheet.footer = {
    label: "Sheet total",
    col: "gross",
    value: formatPence(sum + (subtle ? 100 : 1000)),
  };
  return { type: "footer_total", cells: [{ sheetId: sheet.id, row: -1, col: "gross" }] };
}

function injectCrossQty(sheets: Sheet[], used: Map<string, Set<number>>, rng: Rng, subtle: boolean): Planned | null {
  const invoice = byKind(sheets, "invoice");
  const delivery = byKind(sheets, "delivery");
  const index = take(invoice, used, rng);
  if (index === null) return null;
  lockRef(delivery, used, invoice.rows[index].ref);
  const source = delivery.rows.find((row) => row.ref === invoice.rows[index].ref);
  const unit = parsePence(invoice.rows[index].unit);
  const current = parseIntStrict(source?.qty ?? "");
  if (!source || unit === null || current === null) return null;
  const delta = subtle ? 1 : 3;
  let next = current + (rng() < 0.5 ? -delta : delta);
  if (next < 1) next = current + delta;
  if (next === current) next = current + 1;
  applyMoney(invoice.rows[index], next, unit);
  setFooter(invoice, sumGross(invoice));
  return { type: "cross_qty", cells: [{ sheetId: invoice.id, row: index, col: "qty" }] };
}

function injectCrossPostcode(sheets: Sheet[], used: Map<string, Set<number>>, rng: Rng): Planned | null {
  const invoice = byKind(sheets, "invoice");
  const delivery = byKind(sheets, "delivery");
  const index = take(invoice, used, rng);
  if (index === null) return null;
  const ref = invoice.rows[index].ref;
  lockRef(delivery, used, ref);
  const source = delivery.rows.find((row) => row.ref === ref);
  const town = townByName(invoice.rows[index].town);
  if (!source || !town) return null;
  const options = town.postcodes.filter((code) => code !== invoice.rows[index].postcode && code !== source.postcode);
  if (!options.length) return null;
  invoice.rows[index].postcode = pick(rng, options);
  return { type: "cross_postcode", cells: [{ sheetId: invoice.id, row: index, col: "postcode" }] };
}

function takeMoneyRow(
  level: LevelDef,
  sheets: Sheet[],
  sheet: Sheet,
  used: Map<string, Set<number>>,
  rng: Rng,
): number | null {
  const index = take(sheet, used, rng);
  if (index === null) return null;
  if (level.kind === "split") lockRef(byKind(sheets, "delivery"), used, sheet.rows[index].ref);
  return index;
}

function takeDelivery(
  sheets: Sheet[],
  used: Map<string, Set<number>>,
  rng: Rng,
): { sheet: Sheet; index: number | null } {
  const delivery = byKind(sheets, "delivery");
  const invoice = sheets.find((sheet) => sheet.kind === "invoice");
  const index = take(delivery, used, rng);
  if (index !== null && invoice) lockRef(invoice, used, delivery.rows[index].ref);
  return { sheet: delivery, index };
}

function lockRef(sheet: Sheet, used: Map<string, Set<number>>, ref: string) {
  const index = sheet.rows.findIndex((row) => row.ref === ref);
  if (index >= 0) used.get(sheet.id)?.add(index);
}

function moneySheet(level: LevelDef, sheets: Sheet[]): Sheet {
  return level.kind === "split" ? byKind(sheets, "invoice") : sheets[0];
}

function byKind(sheets: Sheet[], kind: SheetKind): Sheet {
  const sheet = sheets.find((item) => item.kind === kind);
  if (!sheet) throw new Error(`Missing ${kind} sheet`);
  return sheet;
}

function take(sheet: Sheet, used: Map<string, Set<number>>, rng: Rng): number | null {
  const bag = used.get(sheet.id);
  if (!bag) return null;
  const free: number[] = [];
  for (let index = 0; index < sheet.rows.length; index++) {
    if (!bag.has(index)) free.push(index);
  }
  if (!free.length) return null;
  const index = free[Math.floor(rng() * free.length)];
  bag.add(index);
  return index;
}

function dateColumn(sheet: Sheet): "delivered" | "expected" | "ordered" {
  if (sheet.columns.some((column) => column.key === "delivered")) return "delivered";
  if (sheet.columns.some((column) => column.key === "expected")) return "expected";
  return "ordered";
}

function applyMoney(row: Record<string, string>, qty: number, unitPence: number, rate = 20) {
  const net = qty * unitPence;
  const vat = vatPence(net, rate);
  row.qty = String(qty);
  row.unit = formatPence(unitPence);
  row.net = formatPence(net);
  row.vat = formatPence(vat);
  row.gross = formatPence(net + vat);
}

function sumGross(sheet: Sheet): number {
  return sheet.rows.reduce((sum, row) => sum + (parsePence(row.gross) ?? 0), 0);
}

function setFooter(sheet: Sheet, pence: number) {
  if (!sheet.columns.some((column) => column.key === "gross")) return;
  sheet.footer = { label: "Sheet total", col: "gross", value: formatPence(pence) };
}

function nearMiss(sku: string, taken: Set<string>, rng: Rng, subtle: boolean): string | null {
  const chars = sku.split("");
  const attempts: string[] = [];
  const push = (index: number, ch: string) => {
    if (chars[index] === "-" || chars[index] === ch) return;
    const next = chars.slice();
    next[index] = ch;
    attempts.push(next.join(""));
  };
  if (subtle) {
    chars.forEach((ch, index) => {
      for (const alt of LOOKALIKE[ch] ?? []) push(index, alt);
    });
  }
  chars.forEach((ch, index) => {
    if (ch === "-") return;
    if (/\d/.test(ch)) {
      push(index, String((Number(ch) + 1) % 10));
      push(index, String((Number(ch) + 9) % 10));
    } else {
      push(index, String.fromCharCode(((ch.charCodeAt(0) - 65 + 1) % 26) + 65));
    }
  });
  attempts.push(`${sku}X`);
  for (const code of shuffle(rng, [...new Set(attempts)])) {
    if (taken.has(code)) continue;
    if (classifySku(code, SKU_CODES).kind === "typo") return code;
  }
  return null;
}

function uniqueNumbers(rng: Rng, count: number, min: number, max: number, prefix: string): string[] {
  const set = new Set<string>();
  let guard = 0;
  while (set.size < count && guard < 10000) {
    guard += 1;
    set.add(`${prefix}${intBetween(rng, min, max)}`);
  }
  if (set.size < count) throw new Error(`Could not mint ${count} ids`);
  return [...set];
}

function randomOrder(rng: Rng): UkDate {
  return {
    y: rng() < 0.5 ? 2024 : 2025,
    m: intBetween(rng, 1, 12),
    d: intBetween(rng, 1, 28),
  };
}

function samePlan(errors: CaseError[], plan: Planned[]): boolean {
  if (errors.length !== plan.length) return false;
  const left = errors.map(findingSignature).sort();
  const right = plan.map((item) => findingSignature(item)).sort();
  return left.every((signature, index) => signature === right[index]);
}

function overlaps(errors: CaseError[]): boolean {
  const seen = new Set<string>();
  for (const error of errors) {
    for (const cell of error.cells) {
      const key = cellKey(cell);
      if (seen.has(key)) return true;
      seen.add(key);
    }
  }
  return false;
}
