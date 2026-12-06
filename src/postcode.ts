/**
 * Practical UK postcode format: outward code, optional space, inward code.
 * Example: LS1 4DY, M15 4FN, G1 1AA, SO14 2AQ. Letters may be any case.
 * A missing space is still a valid format (LS14DY).
 */
const POSTCODE = /^([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})$/i;

export function normalizePostcode(raw: string): string | null {
  const match = POSTCODE.exec(raw.trim());
  if (!match) return null;
  return `${match[1].toUpperCase()} ${match[2].toUpperCase()}`;
}

export function isValidPostcodeFormat(raw: string): boolean {
  return normalizePostcode(raw) !== null;
}

/** Leading letters of the outward code: LS11 → LS, M15 → M, SO14 → SO, S1 → S. */
export function areaLetters(raw: string): string | null {
  const normalized = normalizePostcode(raw);
  if (!normalized) return null;
  const outward = normalized.split(" ")[0];
  const letters = /^[A-Z]+/.exec(outward);
  return letters ? letters[0] : null;
}
