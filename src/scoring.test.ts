import { describe, expect, it } from "vitest";
import {
  accuracy,
  awardFind,
  formatAccuracy,
  penalize,
  rateStars,
  timeBonus,
  WRONG_PENALTY,
  WRONG_SECONDS,
} from "./scoring";

describe("combos and penalties", () => {
  it("raises the multiplier every consecutive find and caps it at x4", () => {
    expect(awardFind(0)).toEqual({ points: 100, combo: 1, multiplier: 1 });
    expect(awardFind(1)).toEqual({ points: 150, combo: 2, multiplier: 1.5 });
    expect(awardFind(2)).toEqual({ points: 200, combo: 3, multiplier: 2 });
    expect(awardFind(3)).toEqual({ points: 250, combo: 4, multiplier: 2.5 });
    expect(awardFind(7)).toEqual({ points: 400, combo: 8, multiplier: 4 });
  });

  it("breaks the combo and charges points and time, without going below zero", () => {
    expect(WRONG_PENALTY).toBe(60);
    expect(WRONG_SECONDS).toBe(5);
    expect(penalize(200, 30)).toEqual({ score: 140, timeLeft: 25, combo: 0 });
    expect(penalize(10, 3)).toEqual({ score: 0, timeLeft: 0, combo: 0 });
  });

  it("starts the combo over after a miss", () => {
    let combo = 0;
    const gains: number[] = [];
    for (let i = 0; i < 3; i++) {
      const award = awardFind(combo);
      combo = award.combo;
      gains.push(award.points);
    }
    expect(gains).toEqual([100, 150, 200]);
    combo = penalize(500, 40).combo;
    expect(awardFind(combo).points).toBe(100);
  });
});

describe("stars, accuracy, and the time bonus", () => {
  it("gives three stars only for a full clear with at most one false lead", () => {
    expect(rateStars(3, 3, 0)).toBe(3);
    expect(rateStars(5, 5, 1)).toBe(3);
    expect(rateStars(5, 5, 2)).toBe(2);
    expect(rateStars(2, 3, 0)).toBe(2);
    expect(rateStars(4, 5, 3)).toBe(2);
    expect(rateStars(1, 3, 4)).toBe(1);
    expect(rateStars(3, 7, 0)).toBe(1);
    expect(rateStars(0, 4, 6)).toBe(0);
    expect(rateStars(0, 0, 0)).toBe(0);
  });

  it("counts accuracy from finds and false leads", () => {
    expect(accuracy(3, 1)).toBeCloseTo(0.75);
    expect(accuracy(0, 0)).toBe(0);
    expect(formatAccuracy(1, 1)).toBe("50%");
    expect(formatAccuracy(3, 0)).toBe("100%");
  });

  it("pays the clock only when the sheet is clear", () => {
    expect(timeBonus(12.9, true)).toBe(48);
    expect(timeBonus(12.9, false)).toBe(0);
    expect(timeBonus(0, true)).toBe(0);
  });
});
