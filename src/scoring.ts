export const WRONG_PENALTY = 60;
export const WRONG_SECONDS = 5;

export interface Award {
  points: number;
  combo: number;
  multiplier: number;
}

/** Consecutive finds raise the multiplier by 0.5, capped at x4. */
export function awardFind(combo: number): Award {
  const next = combo + 1;
  const multiplier = Math.min(4, 1 + (next - 1) * 0.5);
  return {
    points: Math.round(100 * multiplier),
    combo: next,
    multiplier,
  };
}

export function penalize(score: number, timeLeft: number): {
  score: number;
  timeLeft: number;
  combo: number;
} {
  return {
    score: Math.max(0, score - WRONG_PENALTY),
    timeLeft: Math.max(0, timeLeft - WRONG_SECONDS),
    combo: 0,
  };
}

/** Four points per full second left, and only when every error was found. */
export function timeBonus(secondsLeft: number, allFound: boolean): number {
  if (!allFound) return 0;
  return Math.max(0, Math.floor(secondsLeft)) * 4;
}

export function rateStars(found: number, total: number, wrong: number): 0 | 1 | 2 | 3 {
  if (found <= 0 || total <= 0) return 0;
  if (found >= total && wrong <= 1) return 3;
  if (found >= total || found / total >= 2 / 3) return 2;
  return 1;
}

export function accuracy(found: number, wrong: number): number {
  const attempts = found + wrong;
  return attempts === 0 ? 0 : found / attempts;
}

export function formatAccuracy(found: number, wrong: number): string {
  return `${Math.round(accuracy(found, wrong) * 100)}%`;
}
