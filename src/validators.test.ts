import { describe, expect, it } from "vitest";
import { auditSheets } from "./audit";
import { SKU_CODES, SKUS, TOWNS } from "./catalog";
import { DELIVERY_COLUMNS, INVOICE_COLUMNS, STOCK_COLUMNS } from "./columns";
import { daysInMonth, isLeapYear, parseUkDate } from "./dates";
import { formatPence, parsePence, vatPence } from "./money";
import { areaLetters, isValidPostcodeFormat, normalizePostcode } from "./postcode";
import { classifySku, levenshtein } from "./sku";
import { AI_LINE, CREDIT_LINE, type Sheet } from "./types";

function stock(rows: Record<string, string>[]): Sheet {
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

function cleanStockRow(over: Partial<Record<string, string>> = {}): Record<string, string> {
  return {
    sku: "TEA-2201",
    description: "Breakfast tea",
    depot: "Kirkstall Shed",
    town: "Leeds",
    postcode: "LS1 4DY",
    onHand: "12",
    ...over,
  };
}

describe("UK postcodes", () => {
  it("accepts catalog codes and normalises case and spacing", () => {
    for (const town of TOWNS) {
      for (const code of town.postcodes) {
        expect(isValidPostcodeFormat(code)).toBe(true);
        expect(areaLetters(code)).toBe(town.prefix);
        expect(normalizePostcode(code.toLowerCase())).toBe(code);
        expect(normalizePostcode(code.replace(" ", ""))).toBe(code);
      }
    }
  });

  it("rejects broken formats", () => {
    for (const bad of ["BANANA", "123 456", "LS1 4D", "NO CODE", "99ZZ", "1AA 1AA", ""]) {
      expect(isValidPostcodeFormat(bad)).toBe(false);
      expect(normalizePostcode(bad)).toBeNull();
    }
  });

  it("keeps town prefixes distinct", () => {
    const prefixes = TOWNS.map((town) => town.prefix);
    expect(new Set(prefixes).size).toBe(prefixes.length);
    expect(areaLetters("M15 4FN")).toBe("M");
    expect(areaLetters("SO14 2AQ")).toBe("SO");
    expect(areaLetters("S1 2HH")).toBe("S");
    expect(areaLetters("B1 1AA")).toBe("B");
    expect(areaLetters("BS16 1QY")).toBe("BS");
    expect(areaLetters("LS11 5QN")).toBe("LS");
  });
});

describe("dates", () => {
  it("accepts real UK dates, including leap day 2024", () => {
    expect(parseUkDate("29/02/2024")).toEqual({ y: 2024, m: 2, d: 29 });
    expect(parseUkDate("31/01/2025")).toEqual({ y: 2025, m: 1, d: 31 });
    expect(parseUkDate("30/04/2024")).not.toBeNull();
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2025)).toBe(false);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2025, 2)).toBe(28);
  });

  it("rejects impossible calendar days", () => {
    for (const bad of ["31/02/2024", "31/02/2025", "29/02/2025", "31/04/2024", "31/06/2025", "31/09/2024", "31/11/2024", "00/03/2024", "32/01/2024", "2024-02-01", ""]) {
      expect(parseUkDate(bad)).toBeNull();
    }
  });
});

describe("VAT and money", () => {
  it("rounds VAT to the nearest penny", () => {
    expect(vatPence(1000)).toBe(200);
    expect(vatPence(250)).toBe(50);
    expect(vatPence(333)).toBe(67);
    expect(vatPence(333, 5)).toBe(17);
    expect(formatPence(123450)).toBe("£1,234.50");
    expect(formatPence(67)).toBe("£0.67");
    expect(formatPence(0)).toBe("£0.00");
    expect(parsePence("£1,234.50")).toBe(123450);
    expect(parsePence("£0.67")).toBe(67);
    expect(parsePence("12.00")).toBeNull();
  });

  it("flags a rate other than 20% and a net that does not multiply", () => {
    const sheet: Sheet = {
      id: "purchase",
      title: "Purchase ledger",
      ribbon: "Quarter",
      kind: "purchase",
      columns: [
        ...STOCK_COLUMNS,
        { key: "qty", label: "Qty", align: "right", clickable: true },
        { key: "unit", label: "Unit price", align: "right", clickable: true },
        { key: "net", label: "Line net", align: "right", clickable: true },
        { key: "vat", label: "VAT", align: "right", clickable: true },
        { key: "gross", label: "Line gross", align: "right", clickable: true },
      ],
      uniqueKey: "sku",
      rows: [
        {
          ...cleanStockRow({ sku: "FLR-1180", onHand: "4" }),
          qty: "4",
          unit: "£2.50",
          net: "£10.00",
          vat: "£0.50",
          gross: "£10.50",
        },
      ],
      footer: { label: "Sheet total", col: "gross", value: "£10.50" },
    };
    const errors = auditSheets([sheet], { crossCheck: false });
    expect(errors.map((error) => error.type)).toContain("wrong_vat");
    const vat = errors.find((error) => error.type === "wrong_vat");
    expect(vat?.explanation).toBe("VAT is £0.50, but 20% of the £10.00 net is £2.00.");
    expect(vat?.highlight.col).toBe("vat");
  });
});

describe("SKU catalog", () => {
  it("treats the catalog as valid and spaced more than one edit apart", () => {
    for (const code of SKU_CODES) {
      expect(classifySku(code, SKU_CODES).kind).toBe("valid");
    }
    for (let i = 0; i < SKU_CODES.length; i++) {
      for (let j = i + 1; j < SKU_CODES.length; j++) {
        expect(levenshtein(SKU_CODES[i], SKU_CODES[j])).toBeGreaterThan(1);
      }
    }
    expect(SKUS).toHaveLength(16);
  });

  it("calls a one-character miss a typo and ignores a far miss", () => {
    expect(levenshtein("TEA-2201", "TEA-2202")).toBe(1);
    expect(levenshtein("kitten", "sitting")).toBe(3);
    expect(classifySku("TEA-2202", SKU_CODES)).toEqual({ kind: "typo", nearest: "TEA-2201" });
    expect(classifySku("0IL-4408", SKU_CODES)).toEqual({ kind: "typo", nearest: "OIL-4408" });
    expect(classifySku("NOT-A-SKU", SKU_CODES).kind).toBe("unknown");
  });
});

describe("audit finds exactly the broken cell", () => {
  it("stays quiet on a clean stock row", () => {
    expect(auditSheets([stock([cleanStockRow()])], { crossCheck: false })).toEqual([]);
  });

  it("flags negative stock on the on-hand cell only", () => {
    const errors = auditSheets([stock([cleanStockRow({ onHand: "-4" })])], { crossCheck: false });
    expect(errors).toHaveLength(1);
    expect(errors[0].type).toBe("negative_stock");
    expect(errors[0].cells).toEqual([{ sheetId: "stock", row: 0, col: "onHand" }]);
    expect(errors[0].explanation).toContain("-4");
  });

  it("flags a duplicated SKU on both id cells", () => {
    const errors = auditSheets(
      [
        stock([
          cleanStockRow(),
          cleanStockRow({ sku: "TEA-2201", description: "Mature cheddar", postcode: "LS2 7HZ", onHand: "3" }),
        ]),
      ],
      { crossCheck: false },
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].type).toBe("duplicate");
    expect(errors[0].cells).toHaveLength(2);
  });

  it("flags a bad postcode format and a town mismatch separately", () => {
    const format = auditSheets([stock([cleanStockRow({ postcode: "BANANA" })])], { crossCheck: false });
    expect(format.map((error) => error.type)).toEqual(["postcode_format"]);
    const mismatch = auditSheets([stock([cleanStockRow({ postcode: "M1 1AE" })])], { crossCheck: false });
    expect(mismatch.map((error) => error.type)).toEqual(["postcode_mismatch"]);
    expect(mismatch[0].explanation).toContain("Manchester");
    expect(mismatch[0].explanation).toContain("Leeds");
  });

  it("flags an impossible day and a delivery before the order on the later date", () => {
    const delivery: Sheet = {
      id: "delivery",
      title: "Van route log",
      ribbon: "Yard copy",
      kind: "delivery",
      columns: DELIVERY_COLUMNS,
      uniqueKey: "ref",
      rows: [
        {
          ref: "CN-1001",
          customer: "Lantern Grocer",
          town: "Leeds",
          postcode: "LS1 4DY",
          sku: "TEA-2201",
          description: "Breakfast tea",
          qty: "4",
          ordered: "10/03/2024",
          delivered: "31/02/2024",
        },
        {
          ref: "CN-1002",
          customer: "Moss & Kettle",
          town: "Leeds",
          postcode: "LS2 7HZ",
          sku: "JAM-3310",
          description: "Seville marmalade",
          qty: "2",
          ordered: "18/03/2024",
          delivered: "02/03/2024",
        },
      ],
    };
    const errors = auditSheets([delivery], { crossCheck: false });
    expect(errors.map((error) => error.type).sort()).toEqual(["date_order", "impossible_date"]);
    expect(errors.find((error) => error.type === "impossible_date")?.highlight.col).toBe("delivered");
    expect(errors.find((error) => error.type === "date_order")?.cells).toEqual([
      { sheetId: "delivery", row: 1, col: "delivered" },
    ]);
  });

  it("flags a line net, and not the VAT, when VAT was recalculated from the wrong net", () => {
    const sheet: Sheet = {
      id: "invoice",
      title: "Sales invoice",
      ribbon: "Client copy",
      kind: "invoice",
      columns: INVOICE_COLUMNS,
      uniqueKey: "ref",
      rows: [
        {
          ref: "CN-2001",
          customer: "Lantern Grocer",
          town: "Leeds",
          postcode: "LS1 4DY",
          sku: "TEA-2201",
          description: "Breakfast tea",
          qty: "4",
          unit: "£2.50",
          net: "£15.00",
          vat: "£3.00",
          gross: "£18.00",
        },
      ],
      footer: { label: "Sheet total", col: "gross", value: "£18.00" },
    };
    const errors = auditSheets([sheet], { crossCheck: false });
    expect(errors.map((error) => error.type)).toEqual(["line_total"]);
    expect(errors[0].highlight.col).toBe("net");
  });

  it("flags only the sheet total when every line is consistent", () => {
    const sheet: Sheet = {
      id: "invoice",
      title: "Sales invoice",
      ribbon: "Client copy",
      kind: "invoice",
      columns: INVOICE_COLUMNS,
      uniqueKey: "ref",
      rows: [
        {
          ref: "CN-2001",
          customer: "Lantern Grocer",
          town: "Leeds",
          postcode: "LS1 4DY",
          sku: "TEA-2201",
          description: "Breakfast tea",
          qty: "4",
          unit: "£2.50",
          net: "£10.00",
          vat: "£2.00",
          gross: "£12.00",
        },
      ],
      footer: { label: "Sheet total", col: "gross", value: "£22.00" },
    };
    const errors = auditSheets([sheet], { crossCheck: false });
    expect(errors.map((error) => error.type)).toEqual(["footer_total"]);
    expect(errors[0].highlight.row).toBe(-1);
  });

  it("compares invoice quantity with the delivery note and leaves the maths alone", () => {
    const delivery: Sheet = {
      id: "delivery",
      title: "Delivery note",
      ribbon: "Yard copy",
      kind: "delivery",
      columns: DELIVERY_COLUMNS,
      uniqueKey: "ref",
      rows: [
        {
          ref: "CN-3001",
          customer: "Pebble & Rye",
          town: "Bristol",
          postcode: "BS1 4ST",
          sku: "OIL-4408",
          description: "Rapeseed oil",
          qty: "6",
          ordered: "01/05/2024",
          delivered: "04/05/2024",
        },
      ],
    };
    const invoice: Sheet = {
      id: "invoice",
      title: "Sales invoice",
      ribbon: "Client copy",
      kind: "invoice",
      columns: INVOICE_COLUMNS,
      uniqueKey: "ref",
      rows: [
        {
          ref: "CN-3001",
          customer: "Pebble & Rye",
          town: "Bristol",
          postcode: "BS2 0JA",
          sku: "OIL-4408",
          description: "Rapeseed oil",
          qty: "9",
          unit: "£5.00",
          net: "£45.00",
          vat: "£9.00",
          gross: "£54.00",
        },
      ],
      footer: { label: "Sheet total", col: "gross", value: "£54.00" },
    };
    const errors = auditSheets([delivery, invoice], { crossCheck: true });
    expect(errors.map((error) => error.type).sort()).toEqual(["cross_postcode", "cross_qty"]);
    expect(errors.every((error) => error.highlight.sheetId === "invoice")).toBe(true);
  });
});

describe("credits", () => {
  it("uses the required lines and nothing more personal", () => {
    expect(CREDIT_LINE).toBe(
      "Built by Carl Cheung, based on real operations and data analysis work.",
    );
    expect(AI_LINE).toBe("Built with AI tools (Grok Bot and Cursor).");
  });
});
