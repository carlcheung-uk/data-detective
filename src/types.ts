export type SheetKind = "stock" | "delivery" | "purchase" | "invoice";

export type ErrorType =
  | "duplicate"
  | "postcode_format"
  | "postcode_mismatch"
  | "impossible_date"
  | "date_order"
  | "line_total"
  | "negative_stock"
  | "sku_typo"
  | "wrong_vat"
  | "footer_total"
  | "cross_qty"
  | "cross_postcode";

export interface Column {
  key: string;
  label: string;
  align: "left" | "right";
  clickable: boolean;
}

export interface Footer {
  label: string;
  col: string;
  value: string;
}

export interface Sheet {
  id: string;
  title: string;
  ribbon: string;
  kind: SheetKind;
  columns: Column[];
  rows: Record<string, string>[];
  uniqueKey?: string;
  footer?: Footer;
}

export interface CellRef {
  sheetId: string;
  /** Data row index, or -1 for the footer total. */
  row: number;
  col: string;
}

export interface CaseError {
  id: string;
  type: ErrorType;
  cells: CellRef[];
  highlight: CellRef;
  highlightLabel: string;
  highlightValue: string;
  explanation: string;
}

export interface Round {
  seed: number;
  levelId: string;
  title: string;
  caseNo: string;
  briefing: string;
  timeLimitSec: number;
  sheets: Sheet[];
  errors: CaseError[];
  crossCheck: boolean;
}

export interface LevelDef {
  id: string;
  caseFile: string;
  title: string;
  subtitle: string;
  briefing: string;
  timeLimitSec: number;
  rows: number;
  subtle: boolean;
  crossCheck: boolean;
  kind: "stock" | "delivery" | "purchase" | "split";
  errors: ErrorType[];
}

export function cellKey(ref: CellRef): string {
  return `${ref.sheetId}|${ref.row}|${ref.col}`;
}

export function cellValue(sheet: Sheet, ref: CellRef): string {
  if (ref.row < 0) return sheet.footer?.value ?? "";
  return sheet.rows[ref.row]?.[ref.col] ?? "";
}

export function labelFor(sheet: Sheet, ref: CellRef): string {
  if (ref.row < 0) return sheet.footer?.label ?? ref.col;
  return sheet.columns.find((column) => column.key === ref.col)?.label ?? ref.col;
}

export const CREDIT_LINE =
  "Built by Carl Cheung, based on real operations and data analysis work.";

export const AI_LINE = "Built with AI tools (Grok Bot and Cursor).";

export interface RunResult {
  round: Round;
  score: number;
  foundIds: string[];
  wrong: number;
  bestCombo: number;
  timeLeft: number;
  stars: 0 | 1 | 2 | 3;
  accuracy: number;
  endedBy: "cleared" | "time" | "filed";
  bonus: number;
}
