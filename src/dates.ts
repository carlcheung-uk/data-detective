export interface UkDate {
  y: number;
  m: number;
  d: number;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isLeapYear(year: number): boolean {
  return daysInMonth(year, 2) === 29;
}

export function parseUkDate(raw: string): UkDate | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw.trim());
  if (!match) return null;
  const d = Number(match[1]);
  const m = Number(match[2]);
  const y = Number(match[3]);
  if (m < 1 || m > 12 || y < 2000 || y > 2099) return null;
  if (d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

export function formatUkDate(date: UkDate): string {
  const d = String(date.d).padStart(2, "0");
  const m = String(date.m).padStart(2, "0");
  return `${d}/${m}/${date.y}`;
}

export function dateUtc(date: UkDate): number {
  return Date.UTC(date.y, date.m - 1, date.d);
}

export function shiftDate(date: UkDate, days: number): UkDate {
  const next = new Date(dateUtc(date) + days * 86_400_000);
  return {
    y: next.getUTCFullYear(),
    m: next.getUTCMonth() + 1,
    d: next.getUTCDate(),
  };
}

export function compareDates(a: UkDate, b: UkDate): number {
  return dateUtc(a) - dateUtc(b);
}
