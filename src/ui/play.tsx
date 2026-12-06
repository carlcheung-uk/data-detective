import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { Sfx } from "../audio";
import { CLIENT_NAME } from "../catalog";
import type { LevelDef } from "../types";
import { cellKey, type CellRef, type RunResult } from "../types";
import { generateRound } from "../generate";
import { accuracy, awardFind, penalize, rateStars, timeBonus, WRONG_SECONDS } from "../scoring";
import { recordResult } from "../storage";
import { Lens, MuteButton } from "./bits";
import { Crib } from "./screens";
import { SheetTable } from "./sheet";

interface FloatNote {
  id: number;
  x: number;
  y: number;
  text: string;
  kind: "score" | "stamp";
}

export function PlayScreen({
  level,
  seed,
  muted,
  onMute,
  onDone,
}: {
  level: LevelDef;
  seed: number;
  muted: boolean;
  onMute: () => void;
  onDone: (result: RunResult, isBest: boolean) => void;
}) {
  const round = useMemo(() => generateRound(level, seed), [level, seed]);
  const sfx = useRef(new Sfx());
  const cellMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const error of round.errors) {
      for (const cell of error.cells) map.set(cellKey(cell), error.id);
    }
    return map;
  }, [round]);

  const [found, setFound] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(round.timeLimitSec);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [badCell, setBadCell] = useState<string | null>(null);
  const [floats, setFloats] = useState<FloatNote[]>([]);
  const [crib, setCrib] = useState(false);
  const [hover, setHover] = useState<{ x: number; y: number; label: string; text: string } | null>(null);
  const [fine, setFine] = useState(false);
  const [wide, setWide] = useState(true);

  const foundRef = useRef<string[]>([]);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const bestRef = useRef(0);
  const wrongRef = useRef(0);
  const timeRef = useRef(round.timeLimitSec);
  const doneRef = useRef(false);
  const ending = useRef<RunResult["endedBy"] | null>(null);
  const deadline = useRef(performance.now() + round.timeLimitSec * 1000);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const floatId = useRef(1);

  useEffect(() => {
    sfx.current.muted = muted;
  }, [muted]);

  useEffect(() => {
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const width = window.matchMedia("(min-width: 721px)");
    const sync = () => {
      setFine(query.matches);
      setWide(width.matches);
    };
    sync();
    query.addEventListener("change", sync);
    width.addEventListener("change", sync);
    return () => {
      query.removeEventListener("change", sync);
      width.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    let lastSecond = Math.ceil(round.timeLimitSec);
    const id = window.setInterval(() => {
      if (doneRef.current) return;
      const left = Math.max(0, (deadline.current - performance.now()) / 1000);
      timeRef.current = left;
      setTimeLeft(left);
      const second = Math.ceil(left);
      if (second <= 10 && second > 0 && second < lastSecond) sfx.current.tick();
      lastSecond = second;
      if (left <= 0 && !ending.current) finish("time");
    }, 100);
    return () => window.clearInterval(id);
    // finish reads refs only; the clock belongs to this round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);

  function finish(how: RunResult["endedBy"]) {
    if (doneRef.current) return;
    if (ending.current && how !== ending.current) return;
    doneRef.current = true;
    const foundCount = foundRef.current.length;
    const total = round.errors.length;
    const all = foundCount === total;
    const left = Math.max(0, timeRef.current);
    const bonus = timeBonus(left, all);
    const finalScore = scoreRef.current + bonus;
    const stars = rateStars(foundCount, total, wrongRef.current);
    const result: RunResult = {
      round,
      score: finalScore,
      foundIds: foundRef.current.slice(),
      wrong: wrongRef.current,
      bestCombo: bestRef.current,
      timeLeft: left,
      stars,
      accuracy: accuracy(foundCount, wrongRef.current),
      endedBy: how,
      bonus,
    };
    const isBest = recordResult(level.id, finalScore, stars);
    if (how === "cleared") sfx.current.win();
    else sfx.current.stamp();
    onDoneRef.current(result, isBest);
  }

  function spawn(event: ReactMouseEvent, text: string, kind: FloatNote["kind"]) {
    const id = floatId.current++;
    const note = { id, x: event.clientX, y: event.clientY, text, kind };
    setFloats((current) => [...current, note]);
    window.setTimeout(() => {
      setFloats((current) => current.filter((item) => item.id !== id));
    }, 700);
  }

  function onCell(ref: CellRef, event: ReactMouseEvent) {
    if (doneRef.current) return;
    const key = cellKey(ref);
    const errorId = cellMap.get(key);
    if (errorId && foundRef.current.includes(errorId)) return;
    if (errorId) {
      const award = awardFind(comboRef.current);
      comboRef.current = award.combo;
      bestRef.current = Math.max(bestRef.current, award.combo);
      scoreRef.current += award.points;
      foundRef.current = [...foundRef.current, errorId];
      setFound(foundRef.current);
      setCombo(award.combo);
      setScore(scoreRef.current);
      spawn(event, "Found", "stamp");
      spawn(event, `+${award.points}`, "score");
      if (award.combo >= 2) sfx.current.combo(award.combo);
      else sfx.current.ok();
      if (foundRef.current.length === round.errors.length) {
        ending.current = "cleared";
        window.setTimeout(() => finish("cleared"), 700);
      }
      return;
    }
    const penalty = penalize(scoreRef.current, Math.max(0, timeRef.current));
    scoreRef.current = penalty.score;
    comboRef.current = 0;
    wrongRef.current += 1;
    deadline.current -= WRONG_SECONDS * 1000;
    const left = Math.max(0, (deadline.current - performance.now()) / 1000);
    timeRef.current = left;
    setScore(penalty.score);
    setCombo(0);
    setTimeLeft(left);
    setShakeId(ref.sheetId);
    setBadCell(key);
      spawn(event, "Miss", "score");
    sfx.current.bad();
    window.setTimeout(() => {
      setShakeId((current) => (current === ref.sheetId ? null : current));
      setBadCell((current) => (current === key ? null : current));
    }, 420);
    if (left <= 0) finish("time");
  }

  const foundCells = useMemo(() => {
    const marks = new Set<string>();
    for (const id of found) {
      const error = round.errors.find((item) => item.id === id);
      if (!error) continue;
      for (const cell of error.cells) marks.add(cellKey(cell));
    }
    return marks;
  }, [found, round.errors]);

  const seconds = Math.ceil(timeLeft);
  const left = round.errors.length - found.length;
  const multiplier = combo >= 1 ? Math.min(4, 1 + (combo - 1) * 0.5) : 1;
  const multLabel = Number.isInteger(multiplier) ? `x${multiplier}` : `x${multiplier.toFixed(1)}`;

  return (
    <div className="screen play-screen">
      <header className="play-bar">
        <div className="case-id">
          <p className="eyebrow">
            {level.caseFile} · {round.caseNo} · {CLIENT_NAME}
          </p>
          <h1>{level.title}</h1>
        </div>
        <div className="meters">
          <div className={seconds <= 10 ? "meter timer urgent" : "meter timer"}>
            <span>Time</span>
            <strong>{seconds}</strong>
          </div>
          <div className="meter">
            <span>Score</span>
            <strong>{score}</strong>
          </div>
          <div className="meter">
            <span>Combo</span>
            <strong key={combo} className={combo >= 2 ? "pop" : undefined}>
              {combo >= 2 ? multLabel : "—"}
            </strong>
          </div>
          <div className="meter errors" aria-live="polite">
            <span>Errors left</span>
            <strong>{left}</strong>
          </div>
        </div>
        <div className="play-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setCrib((open) => !open)}>
            {crib ? "Hide crib" : "Crib sheet"}
          </button>
          <MuteButton muted={muted} onToggle={onMute} />
          <button type="button" className="btn btn-ghost file-case" onClick={() => finish("filed")}>
            File the case
          </button>
        </div>
      </header>
      <p className="briefing">{round.briefing}</p>
      <div className="pips" aria-hidden="true">
        {round.errors.map((error) => (
          <i key={error.id} className={found.includes(error.id) ? "on" : ""} />
        ))}
      </div>
      {crib && <Crib crossCheck={level.crossCheck} onClose={() => setCrib(false)} />}
      <div className={round.sheets.length > 1 ? "ledger two" : "ledger"}>
        {round.sheets.map((sheet) => (
          <SheetTable
            key={sheet.id}
            sheet={sheet}
            found={foundCells}
            badCell={badCell}
            shake={shakeId === sheet.id}
            onCell={onCell}
            onHover={fine ? setHover : undefined}
          />
        ))}
      </div>
      <p className="swipe-hint">Scroll a sheet sideways if a column sits out of frame.</p>
      {hover && fine && wide && <Lens x={hover.x} y={hover.y} label={hover.label} text={hover.text} />}
      {floats.map((note) => (
        <span key={note.id} className={note.kind === "stamp" ? "floater stamp-pop" : "floater score-pop"} style={{ left: note.x, top: note.y }}>
          {note.text}
        </span>
      ))}
    </div>
  );
}
