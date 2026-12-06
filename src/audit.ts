import { SKU_CODES, townByName, townNameForPrefix } from "./catalog";
import { compareDates, parseUkDate } from "./dates";
import { formatPence, parseIntStrict, parsePence, vatPence } from "./money";
import { areaLetters, normalizePostcode } from "./postcode";
import { classifySku } from "./sku";
import type { CaseError, CellRef, ErrorType, Sheet } from "./types";
import { cellKey, cellValue, labelFor } from "./types";

export interface AuditOptions {
  crossCheck: boolean;
}

const DATE_COLUMNS = ["ordered", "delivered", "expected"] as const;

interface LaterDate {
  earlier: "ordered";
  later: "delivered" | "expected";
  laterWord: "Delivered" | "Expected";
}

const LATER_DATES: LaterDate[] = [
  { earlier: "ordered", later: "delivered", laterWord: "Delivered" },
  { earlier: "ordered", later: "expected", laterWord: "Expected" },
];

export function auditSheets(sheets: Sheet[], options: AuditOptions): CaseError[] {
  const errors: CaseError[] = [];
  for (const sheet of sheets) {
    errors.push(...auditSheet(sheet));
  }
  if (options.crossCheck) errors.push(...auditCross(sheets));
  return sortErrors(errors);
}

function auditSheet(sheet: Sheet): CaseError[] {
  const errors: CaseError[] = [];
  errors.push(...auditDuplicates(sheet));
  sheet.rows.forEach((row, index) => {
    errors.push(...auditRow(sheet, row, index));
  });
  const footer = auditFooter(sheet);
  if (footer) errors.push(footer);
  return errors;
}

function auditDuplicates(sheet: Sheet): CaseError[] {
  if (!sheet.uniqueKey) return [];
  const key = sheet.uniqueKey;
  const groups = new Map<string, number[]>();
  sheet.rows.forEach((row, index) => {
    const value = row[key];
    const bucket = groups.get(value) ?? [];
    bucket.push(index);
    groups.set(value, bucket);
  });
  const errors: CaseError[] = [];
  for (const [value, indexes] of groups) {
    if (!value || indexes.length < 2) continue;
    const cells = indexes.map((row) => ({ sheetId: sheet.id, row, col: key }));
    const label = sheet.columns.find((column) => column.key === key)?.label ?? key;
    errors.push(
      makeError(sheet, "duplicate", cells, cells[0], duplicateSentence(label, value)),
    );
  }
  return errors;
}

function duplicateSentence(label: string, value: string): string {
  return `${label} ${value} is written on more than one row, and each one has to be unique.`;
}

function auditRow(sheet: Sheet, row: Record<string, string>, index: number): CaseError[] {
  const errors: CaseError[] = [];
  const at = (col: string): CellRef => ({ sheetId: sheet.id, row: index, col });

  if ("sku" in row) {
    const sku = classifySku(row.sku, SKU_CODES);
    if (sku.kind === "typo" && sku.nearest) {
      errors.push(
        makeError(
          sheet,
          "sku_typo",
          [at("sku")],
          at("sku"),
          `SKU ${row.sku} is a near-miss of catalog code ${sku.nearest}.`,
        ),
      );
    } else if (sku.kind === "unknown") {
      errors.push(
        makeError(
          sheet,
          "sku_typo",
          [at("sku")],
          at("sku"),
          `SKU ${row.sku} is not in the Hearth & Crate catalog.`,
        ),
      );
    }
  }

  if ("onHand" in row) {
    const qty = parseIntStrict(row.onHand);
    if (qty === null) {
      errors.push(
        makeError(
          sheet,
          "negative_stock",
          [at("onHand")],
          at("onHand"),
          `On-hand value ${row.onHand} is not a whole number of units.`,
        ),
      );
    } else if (qty < 0) {
      const who = "sku" in row ? ` for ${row.sku}` : "";
      errors.push(
        makeError(
          sheet,
          "negative_stock",
          [at("onHand")],
          at("onHand"),
          `On-hand stock${who} is ${qty}, and a bin count cannot be negative.`,
        ),
      );
    }
  }

  if ("postcode" in row && "town" in row) {
    const normalized = normalizePostcode(row.postcode);
    if (!normalized) {
      errors.push(
        makeError(
          sheet,
          "postcode_format",
          [at("postcode")],
          at("postcode"),
          `Postcode ${row.postcode} is not a valid UK postcode.`,
        ),
      );
    } else {
      const prefix = areaLetters(normalized);
      const town = townByName(row.town);
      if (!town || prefix !== town.prefix) {
        const owner = prefix ? townNameForPrefix(prefix) : null;
        const where = owner ? `belongs to ${owner}` : `does not belong to ${row.town}`;
        errors.push(
          makeError(
            sheet,
            "postcode_mismatch",
            [at("postcode")],
            at("postcode"),
            `Postcode ${normalized} ${where}, but this row is filed under ${row.town}.`,
          ),
        );
      }
    }
  }

  for (const col of DATE_COLUMNS) {
    if (!(col in row)) continue;
    if (!parseUkDate(row[col])) {
      errors.push(
        makeError(
          sheet,
          "impossible_date",
          [at(col)],
          at(col),
          `The date ${row[col]} is not a real calendar day.`,
        ),
      );
    }
  }

  for (const pair of LATER_DATES) {
    if (!(pair.earlier in row) || !(pair.later in row)) continue;
    const earlier = parseUkDate(row[pair.earlier]);
    const later = parseUkDate(row[pair.later]);
    if (!earlier || !later) continue;
    if (compareDates(later, earlier) < 0) {
      errors.push(
        makeError(
          sheet,
          "date_order",
          [at(pair.later)],
          at(pair.later),
          `${pair.laterWord} on ${row[pair.later]}, which is before the order date ${row[pair.earlier]}.`,
        ),
      );
    }
  }

  if ("qty" in row && "unit" in row && "net" in row) {
    const qty = parseIntStrict(row.qty);
    const unit = parsePence(row.unit);
    const net = parsePence(row.net);
    if (qty === null || unit === null || net === null || qty * unit !== net) {
      const expected =
        qty !== null && unit !== null ? formatPence(qty * unit) : "a matching product";
      errors.push(
        makeError(
          sheet,
          "line_total",
          [at("net")],
          at("net"),
          `Line net is ${row.net}, but ${row.qty} x ${row.unit} comes to ${expected}.`,
        ),
      );
    }
  }

  if ("net" in row && "vat" in row) {
    const net = parsePence(row.net);
    const vat = parsePence(row.vat);
    if (net !== null && vat !== null && vat !== vatPence(net)) {
      errors.push(
        makeError(
          sheet,
          "wrong_vat",
          [at("vat")],
          at("vat"),
          `VAT is ${row.vat}, but 20% of the ${row.net} net is ${formatPence(vatPence(net))}.`,
        ),
      );
    } else if (net === null || vat === null) {
      errors.push(
        makeError(
          sheet,
          "wrong_vat",
          [at("vat")],
          at("vat"),
          `VAT ${row.vat} does not read as 20% of net ${row.net}.`,
        ),
      );
    }
  }

  if ("net" in row && "vat" in row && "gross" in row) {
    const net = parsePence(row.net);
    const vat = parsePence(row.vat);
    const gross = parsePence(row.gross);
    if (net === null || vat === null || gross === null || net + vat !== gross) {
      const expected = net !== null && vat !== null ? formatPence(net + vat) : "net plus VAT";
      errors.push(
        makeError(
          sheet,
          "line_total",
          [at("gross")],
          at("gross"),
          `Line gross is ${row.gross}, but net plus VAT comes to ${expected}.`,
        ),
      );
    }
  }

  return errors;
}

function auditFooter(sheet: Sheet): CaseError | null {
  if (!sheet.footer) return null;
  const col = sheet.columns.some((column) => column.key === "gross") ? "gross" : "net";
  let sum = 0;
  for (const row of sheet.rows) {
    const parsed = parsePence(row[col] ?? "");
    if (parsed === null) return null;
    sum += parsed;
  }
  const shown = parsePence(sheet.footer.value);
  if (shown === null || shown !== sum) {
    const ref: CellRef = { sheetId: sheet.id, row: -1, col: sheet.footer.col };
    return makeError(
      sheet,
      "footer_total",
      [ref],
      ref,
      `The sheet total is ${sheet.footer.value}, but the line grosses add up to ${formatPence(sum)}.`,
    );
  }
  return null;
}

function auditCross(sheets: Sheet[]): CaseError[] {
  const delivery = sheets.find((sheet) => sheet.kind === "delivery");
  const invoice = sheets.find((sheet) => sheet.kind === "invoice");
  if (!delivery || !invoice) return [];
  const byRef = new Map<string, { row: Record<string, string>; index: number }>();
  delivery.rows.forEach((row, index) => byRef.set(row.ref, { row, index }));
  const errors: CaseError[] = [];
  invoice.rows.forEach((row, index) => {
    const source = byRef.get(row.ref);
    if (!source) return;
    const at = (col: string): CellRef => ({ sheetId: invoice.id, row: index, col });
    if (row.qty !== source.row.qty) {
      errors.push(
        makeError(
          invoice,
          "cross_qty",
          [at("qty")],
          at("qty"),
          `Invoice quantity for ${row.ref} is ${row.qty}, but the delivery note shows ${source.row.qty}.`,
        ),
      );
    }
    const invoiceCode = normalizePostcode(row.postcode);
    const deliveryCode = normalizePostcode(source.row.postcode);
    const town = townByName(row.town);
    const prefix = invoiceCode ? areaLetters(invoiceCode) : null;
    const townOk = Boolean(invoiceCode && town && prefix === town.prefix);
    if (invoiceCode && deliveryCode && townOk && invoiceCode !== deliveryCode) {
      errors.push(
        makeError(
          invoice,
          "cross_postcode",
          [at("postcode")],
          at("postcode"),
          `Invoice postcode ${invoiceCode} does not match the delivery note postcode ${deliveryCode} on ${row.ref}.`,
        ),
      );
    }
  });
  return errors;
}

function makeError(
  sheet: Sheet,
  type: ErrorType,
  cells: CellRef[],
  highlight: CellRef,
  explanation: string,
): CaseError {
  const id = `${type}|${cells.map(cellKey).sort().join("&")}`;
  return {
    id,
    type,
    cells,
    highlight,
    highlightLabel: labelFor(sheet, highlight),
    highlightValue: cellValue(sheet, highlight),
    explanation,
  };
}

function sortErrors(errors: CaseError[]): CaseError[] {
  return errors.slice().sort((a, b) => {
    const ar = a.highlight.row;
    const br = b.highlight.row;
    if (a.highlight.sheetId !== b.highlight.sheetId) {
      return a.highlight.sheetId.localeCompare(b.highlight.sheetId);
    }
    if (ar !== br) return ar - br;
    return a.highlight.col.localeCompare(b.highlight.col);
  });
}

export function findingSignature(error: Pick<CaseError, "type" | "cells">): string {
  return `${error.type}|${error.cells.map(cellKey).sort().join("&")}`;
}
