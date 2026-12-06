interface LevelSave {
  bestScore: number;
  bestStars: number;
}

interface Save {
  mute: boolean;
  levels: Record<string, LevelSave>;
}

const KEY = "data-detective-v1";

function empty(): Save {
  return { mute: false, levels: {} };
}

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Partial<Save>;
    return {
      mute: Boolean(parsed.mute),
      levels: parsed.levels && typeof parsed.levels === "object" ? parsed.levels : {},
    };
  } catch {
    return empty();
  }
}

function writeSave(save: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* Storage can be blocked. The case still plays. */
  }
}

export function setMuted(mute: boolean) {
  const save = loadSave();
  save.mute = mute;
  writeSave(save);
}

export function clearScores() {
  const save = loadSave();
  save.levels = {};
  writeSave(save);
}

/** Returns true when this score is a new personal best. */
export function recordResult(levelId: string, score: number, stars: number): boolean {
  const save = loadSave();
  const previous = save.levels[levelId];
  const isBest = !previous || score > previous.bestScore;
  save.levels[levelId] = {
    bestScore: Math.max(score, previous?.bestScore ?? 0),
    bestStars: Math.max(stars, previous?.bestStars ?? 0),
  };
  writeSave(save);
  return isBest;
}
