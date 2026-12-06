import type { Column } from "./types";

function col(key: string, label: string, align: "left" | "right", clickable = true): Column {
  return { key, label, align, clickable };
}

export const STOCK_COLUMNS: Column[] = [
  col("sku", "SKU", "left"),
  col("description", "Description", "left", false),
  col("depot", "Depot", "left", false),
  col("town", "Town", "left"),
  col("postcode", "Postcode", "left"),
  col("onHand", "On hand", "right"),
];

export const DELIVERY_COLUMNS: Column[] = [
  col("ref", "Consignment", "left"),
  col("qty", "Qty", "right"),
  col("postcode", "Postcode", "left"),
  col("ordered", "Ordered", "left"),
  col("delivered", "Delivered", "left"),
  col("town", "Town", "left"),
  col("sku", "SKU", "left"),
  col("customer", "Customer", "left", false),
  col("description", "Description", "left", false),
];

export const PURCHASE_COLUMNS: Column[] = [
  col("lineId", "PO line", "left"),
  col("qty", "Qty", "right"),
  col("unit", "Unit price", "right"),
  col("net", "Line net", "right"),
  col("vat", "VAT", "right"),
  col("gross", "Line gross", "right"),
  col("postcode", "Postcode", "left"),
  col("ordered", "Ordered", "left"),
  col("expected", "Expected", "left"),
  col("town", "Town", "left"),
  col("sku", "SKU", "left"),
  col("supplier", "Supplier", "left", false),
  col("description", "Description", "left", false),
];

export const INVOICE_COLUMNS: Column[] = [
  col("ref", "Consignment", "left"),
  col("qty", "Qty", "right"),
  col("postcode", "Postcode", "left"),
  col("unit", "Unit price", "right"),
  col("net", "Line net", "right"),
  col("vat", "VAT", "right"),
  col("gross", "Line gross", "right"),
  col("town", "Town", "left"),
  col("sku", "SKU", "left"),
  col("customer", "Customer", "left", false),
  col("description", "Description", "left", false),
];
