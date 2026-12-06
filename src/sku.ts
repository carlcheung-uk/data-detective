export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export interface SkuClass {
  kind: "valid" | "typo" | "unknown";
  nearest: string | null;
}

/** A typo is one edit from exactly one catalog code, and not itself in the catalog. */
export function classifySku(sku: string, catalog: readonly string[]): SkuClass {
  if (catalog.includes(sku)) return { kind: "valid", nearest: sku };
  let nearest: string | null = null;
  let nearCount = 0;
  let bestDistance = Infinity;
  let bestCode: string | null = null;
  for (const code of catalog) {
    const distance = levenshtein(sku, code);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestCode = code;
    }
    if (distance === 1) {
      nearCount += 1;
      nearest = code;
    }
  }
  if (nearCount === 1 && nearest) return { kind: "typo", nearest };
  return { kind: "unknown", nearest: bestCode };
}
