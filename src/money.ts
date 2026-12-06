/** Whole pence. Display is always £ and two decimals, with thousands commas. */

export function formatPence(pence: number): string {
  const sign = pence < 0 ? "-" : "";
  const abs = Math.abs(Math.round(pence));
  const pounds = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, "0");
  const withCommas = String(pounds).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}£${withCommas}.${rem}`;
}

export function parsePence(raw: string): number | null {
  const match = /^(-)?£(\d{1,3}(,\d{3})*|\d+)\.(\d{2})$/.exec(raw.trim());
  if (!match) return null;
  const pounds = Number(match[2].replace(/,/g, ""));
  const rem = Number(match[4]);
  if (!Number.isFinite(pounds) || !Number.isFinite(rem)) return null;
  const value = pounds * 100 + rem;
  return match[1] ? -value : value;
}

/** Nearest penny. Half pennies round away from zero via Math.round. */
export function vatPence(netPence: number, ratePercent = 20): number {
  return Math.round((netPence * ratePercent) / 100);
}

export function parseIntStrict(raw: string): number | null {
  if (!/^-?\d+$/.test(raw.trim())) return null;
  const value = Number(raw.trim());
  return Number.isSafeInteger(value) ? value : null;
}
