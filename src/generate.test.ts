import { describe, expect, it } from "vitest";
import { auditSheets } from "./audit";
import { townByName } from "./catalog";
import { parseUkDate, compareDates } from "./dates";
import { buildCleanSheets, generateRound } from "./generate";
import { LEVELS } from "./levels";
import { parseIntStrict, parsePence, vatPence } from "./money";
import { areaLetters, normalizePostcode } from "./postcode";
import { classifySku } from "./sku";
import { SKU_CODES } from "./catalog";
import { cellValue, type CaseError, type Round, type Sheet } from "./types";

const SEEDS = [1, 2, 3, 7, 11, 21, 42, 99, 128, 256, 512, 1000, 4096, 9001, 99991];

function oneSentence(text: string) {
  expect(text.includes("\n")).toBe(false);
  expect(text.length).toBeGreaterThan(20);
  expect(text.length).toBeLessThan(240);
  const stripped = text.replace(/\d\.\d/g, "0");
  expect(stripped.endsWith(".")).toBe(true);
  expect(stripped.slice(0, -1).includes(".")).toBe(false);
}

function sheetOf(round: Round, id: string): Sheet {
  const sheet = round.sheets.find((item) => item.id === id);
  if (!sheet) throw new Error(`missing ${id}`);
  return sheet;
}

function assertErrorMeansWhatItSays(round: Round, error: CaseError) {
  oneSentence(error.explanation);
  const sheet = sheetOf(round, error.highlight.sheetId);
  expect(error.highlightValue).toBe(cellValue(sheet, error.highlight));
  expect(new Set(error.cells.map((cell) => `${cell.sheetId}|${cell.row}|${cell.col}`)).size).toBe(error.cells.length);
  for (const cell of error.cells) {
    const host = sheetOf(round, cell.sheetId);
    if (cell.row < 0) {
      expect(host.footer?.col).toBe(cell.col);
    } else {
      expect(host.columns.find((column) => column.key === cell.col)?.clickable).toBe(true);
    }
  }

  if (error.type === "negative_stock") {
    expect(parseIntStrict(error.highlightValue)!).toBeLessThan(0);
  }
  if (error.type === "postcode_format") {
    expect(normalizePostcode(error.highlightValue)).toBeNull();
  }
  if (error.type === "postcode_mismatch") {
    const row = sheet.rows[error.highlight.row];
    const prefix = areaLetters(row.postcode);
    expect(prefix).not.toBe(townByName(row.town)?.prefix);
  }
  if (error.type === "impossible_date") {
    expect(parseUkDate(error.highlightValue)).toBeNull();
  }
  if (error.type === "date_order") {
    const row = sheet.rows[error.highlight.row];
    const earlier = parseUkDate(row.ordered);
    const later = parseUkDate(row[error.highlight.col]);
    expect(earlier).not.toBeNull();
    expect(later).not.toBeNull();
    expect(compareDates(later!, earlier!)).toBeLessThan(0);
  }
  if (error.type === "sku_typo") {
    expect(classifySku(error.highlightValue, SKU_CODES).kind).toBe("typo");
  }
  if (error.type === "duplicate") {
    expect(error.cells.length).toBeGreaterThan(1);
    const values = error.cells.map((cell) => cellValue(sheetOf(round, cell.sheetId), cell));
    expect(new Set(values).size).toBe(1);
  }
  if (error.type === "line_total") {
    const row = sheet.rows[error.highlight.row];
    expect(parseIntStrict(row.qty)! * parsePence(row.unit)!).not.toBe(parsePence(row.net));
    expect(parsePence(row.vat)).toBe(vatPence(parsePence(row.net)!));
    expect(parsePence(row.gross)).toBe(parsePence(row.net)! + parsePence(row.vat)!);
  }
  if (error.type === "wrong_vat") {
    const row = sheet.rows[error.highlight.row];
    expect(parseIntStrict(row.qty)! * parsePence(row.unit)!).toBe(parsePence(row.net));
    expect(parsePence(row.vat)).not.toBe(vatPence(parsePence(row.net)!));
    expect(parsePence(row.gross)).toBe(parsePence(row.net)! + parsePence(row.vat)!);
  }
  if (error.type === "footer_total") {
    const sum = sheet.rows.reduce((total, row) => total + (parsePence(row.gross) ?? 0), 0);
    expect(parsePence(sheet.footer!.value)).not.toBe(sum);
  }
  if (error.type === "cross_qty" || error.type === "cross_postcode") {
    const row = sheet.rows[error.highlight.row];
    const delivery = round.sheets.find((item) => item.kind === "delivery");
    const source = delivery?.rows.find((item) => item.ref === row.ref);
    expect(source).toBeTruthy();
    expect(parseIntStrict(row.qty)! * parsePence(row.unit)!).toBe(parsePence(row.net));
    expect(parsePence(row.vat)).toBe(vatPence(parsePence(row.net)!));
    if (error.type === "cross_qty") expect(row.qty).not.toBe(source!.qty);
    if (error.type === "cross_postcode") {
      expect(normalizePostcode(row.postcode)).not.toBe(normalizePostcode(source!.postcode));
      expect(areaLetters(row.postcode)).toBe(townByName(row.town)?.prefix);
    }
  }
}

describe("procedural cases", () => {
  it("builds clean sheets with nothing to find", () => {
    for (const level of LEVELS) {
      for (const seed of [1, 8, 77]) {
        const sheets = buildCleanSheets(level, seed);
        expect(auditSheets(sheets, { crossCheck: level.crossCheck })).toEqual([]);
      }
    }
  });

  it("injects each case's errors and no others, across seeds", () => {
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        const round = generateRound(level, seed);
        expect(round.errors.map((error) => error.type).sort()).toEqual([...level.errors].sort());
        expect(round.timeLimitSec).toBeGreaterThanOrEqual(60);
        expect(round.timeLimitSec).toBeLessThanOrEqual(90);
        const again = auditSheets(round.sheets, { crossCheck: level.crossCheck });
        expect(again.map((error) => error.id).sort()).toEqual(round.errors.map((error) => error.id).sort());
        const seen = new Set<string>();
        for (const error of round.errors) {
          assertErrorMeansWhatItSays(round, error);
          for (const cell of error.cells) {
            const key = `${cell.sheetId}|${cell.row}|${cell.col}`;
            expect(seen.has(key)).toBe(false);
            seen.add(key);
          }
        }
      }
    }
  });

  it("replays the same seed and varies a different one", () => {
    const level = LEVELS[0];
    expect(JSON.stringify(generateRound(level, 5))).toBe(JSON.stringify(generateRound(level, 5)));
    expect(JSON.stringify(generateRound(level, 5).sheets)).not.toBe(JSON.stringify(generateRound(level, 6).sheets));
  });

  it("puts cross-table checks on the invoice from case 3 onward", () => {
    const split = LEVELS.filter((level) => level.crossCheck);
    expect(split.map((level) => level.id)).toEqual(["split-ledger", "night-audit"]);
    const round = generateRound(split[0], 3);
    expect(round.sheets.map((sheet) => sheet.kind)).toEqual(["delivery", "invoice"]);
    const cross = round.errors.filter((error) => error.type.startsWith("cross_"));
    expect(cross.length).toBeGreaterThan(0);
    expect(cross.every((error) => error.highlight.sheetId === "invoice")).toBe(true);
  });
});
