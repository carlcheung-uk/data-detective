import { CLIENT_NAME, SKUS, TOWNS } from "../catalog";
import { LEVELS } from "../levels";
import { formatAccuracy } from "../scoring";
import type { LevelDef, RunResult } from "../types";
import { AI_LINE, CREDIT_LINE, cellKey, cellValue, labelFor } from "../types";
import { loadSave } from "../storage";
import { MagnifierLogo, MuteButton, Stars } from "./bits";

export function TitleScreen({
  muted,
  onMute,
  onPlay,
  onHow,
}: {
  muted: boolean;
  onMute: () => void;
  onPlay: () => void;
  onHow: () => void;
}) {
  return (
    <div className="screen title-screen">
      <div className="mute-corner">
        <MuteButton muted={muted} onToggle={onMute} />
      </div>
      <article className="dossier hero">
        <MagnifierLogo />
        <p className="eyebrow">{CLIENT_NAME} · night desk</p>
        <h1 className="wordmark">Data Detective</h1>
        <p className="lede">A crooked figure is hiding in the grid. Find it before the clock does.</p>
        <div className="btn-row">
          <button type="button" className="btn btn-brass" onClick={onPlay}>
            Open the cabinet
          </button>
          <button type="button" className="btn" onClick={onHow}>
            How to play
          </button>
        </div>
      </article>
      <footer className="credit">
        <p>{CREDIT_LINE}</p>
        <p className="ai-line">{AI_LINE}</p>
      </footer>
    </div>
  );
}

export function HowToPlay({ onBack }: { onBack: () => void }) {
  return (
    <div className="screen stack">
      <div className="screen-top">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Back
        </button>
      </div>
      <article className="paper prose">
        <p className="eyebrow">Briefing</p>
        <h1>How to play</h1>
        <p>
          You get a case file and a clock, sixty to ninety seconds. Most of the grid is honest. A few cells are not.
          Tap or click the bad cell itself. The counter shows how many are left. It does not show where.
        </p>
        <h2>Score</h2>
        <p>
          A correct cell stamps FOUND and starts a combo. Each find in a row pays more: 100, then 150, 200, 250, up to
          400. A wrong cell costs 60 points and 5 seconds, and the combo breaks. Tapping a cell you already solved does
          nothing, so hammering the sheet does not pay. Clearing every error adds a small time bonus.
        </p>
        <h2>Stars</h2>
        <ul>
          <li>3 stars: every error, and at most one false lead.</li>
          <li>2 stars: every error with more false leads, or at least two thirds found.</li>
          <li>1 star: at least one error found.</li>
        </ul>
        <p>Best scores and stars stay in this browser.</p>
        <h2>What to tap</h2>
        <ul>
          <li>Stock below zero: tap the on-hand number.</li>
          <li>The same consignment, PO line, or SKU twice: tap either copy of the id.</li>
          <li>A postcode that is not a UK format, such as BANANA: tap the postcode.</li>
          <li>A real postcode filed under the wrong town: tap the postcode. The town name is right. Leeds is LS, Manchester is M, Bristol is BS. The crib lists the rest.</li>
          <li>A date that is not a real day, such as 31 February or 29 February in 2025: tap that date.</li>
          <li>A delivery or expected date before the order date: tap that later date. The order date is right.</li>
          <li>A line net that is not quantity times the unit price: tap the line net. VAT on that row follows the printed net.</li>
          <li>VAT that is not 20% of the printed line net: tap VAT. Check this only after the multiplication already works.</li>
          <li>A sheet total that is not the sum of the line grosses: tap the total.</li>
          <li>A SKU that is a near-miss of a catalog code, including a 0 written as O: tap the SKU.</li>
        </ul>
        <h2>Two sheets</h2>
        <p>
          From The Split Ledger onward, a delivery note sits beside the invoice. The note is what left the yard. If the
          invoice quantity or postcode does not match, the bad cell is on the invoice. The note can still carry an
          impossible date. SKUs are checked against the catalog, not against the other sheet.
        </p>
        <p>
          Descriptions, customers, suppliers, and depots are notes, not buttons. The crib sheet inside a case lists every
          town code and SKU. File the case early if you want the debrief before the clock dies.
        </p>
        <p>Sound is generated in the browser. Mute sits on every screen. Nothing about you is sent anywhere.</p>
      </article>
    </div>
  );
}

export function LevelSelect({
  muted,
  onMute,
  onOpen,
  onBack,
  onClear,
  revision,
}: {
  muted: boolean;
  onMute: () => void;
  onOpen: (level: LevelDef) => void;
  onBack: () => void;
  onClear: () => void;
  revision: number;
}) {
  const save = loadSave();
  void revision;
  return (
    <div className="screen stack">
      <div className="screen-top">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Back
        </button>
        <MuteButton muted={muted} onToggle={onMute} />
      </div>
      <header className="section-head">
        <p className="eyebrow">The cabinet</p>
        <h1>Choose a case</h1>
        <p className="lede tight">
          Later files are longer, the mistakes get quieter, and from case 03 you compare two sheets.
        </p>
      </header>
      <div className="cabinet">
        {LEVELS.map((level, index) => {
          const best = save.levels[level.id];
          return (
            <button key={level.id} type="button" className="case-card" onClick={() => onOpen(level)}>
              <span className="tab">{level.caseFile}</span>
              {index === 0 && <span className="start-here">Start here</span>}
              <strong>{level.title}</strong>
              <em>{level.subtitle}</em>
              <span className="card-meta">
                {best ? <Stars n={best.bestStars} /> : <span className="unopened">Unopened</span>}
                <span>{level.timeLimitSec}s</span>
                {best ? <span>Best {best.bestScore}</span> : null}
                {level.crossCheck ? <span>Two sheets</span> : null}
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" className="btn btn-ghost clear-scores" onClick={onClear}>
        Clear best scores
      </button>
    </div>
  );
}

export function DebriefScreen({
  result,
  isBest,
  onReplay,
  onCabinet,
}: {
  result: RunResult;
  isBest: boolean;
  onReplay: () => void;
  onCabinet: () => void;
}) {
  const total = result.round.errors.length;
  const found = result.foundIds.length;
  const missed = total - found;
  const foundSet = new Set(result.foundIds);
  const headline =
    result.endedBy === "cleared" ? "Every error noted" : result.endedBy === "time" ? "Time ran out" : "You filed early";
  const stamp = result.stars === 3 ? "Cleared" : result.stars === 2 ? "Filed" : result.stars === 1 ? "Thin file" : "Cold case";

  return (
    <div className="screen stack">
      <div className="debrief">
        <article className="paper stats-card">
          <p className="eyebrow">
            {result.round.caseNo} · {CLIENT_NAME}
          </p>
          <h1>{result.round.title}</h1>
          <p className={`big-stamp stamp-${result.stars}`}>{stamp}</p>
          <p className="headline">{headline}</p>
          <p className="score-readout">
            <span>Score</span>
            <strong>{result.score}</strong>
          </p>
          {isBest && result.score > 0 && <p className="new-best">New best</p>}
          {result.bonus > 0 && <p className="bonus">Includes a {result.bonus} point time bonus.</p>}
          <Stars n={result.stars} />
          <dl className="stat-list">
            <div>
              <dt>Found</dt>
              <dd>
                {found} of {total}
              </dd>
            </div>
            <div>
              <dt>Missed</dt>
              <dd>{missed}</dd>
            </div>
            <div>
              <dt>Accuracy</dt>
              <dd>{formatAccuracy(found, result.wrong)}</dd>
            </div>
            <div>
              <dt>Best combo</dt>
              <dd>{result.bestCombo}</dd>
            </div>
          </dl>
          <div className="btn-row">
            <button type="button" className="btn btn-brass" onClick={onReplay}>
              Replay case
            </button>
            <button type="button" className="btn" onClick={onCabinet}>
              Cabinet
            </button>
          </div>
          <footer className="credit on-paper">
            <p>{CREDIT_LINE}</p>
            <p className="ai-line">{AI_LINE}</p>
          </footer>
        </article>
        <article className="paper notes">
          <p className="eyebrow">Case notes</p>
          <h2>What was wrong</h2>
          <ol className="note-list">
            {result.round.errors.map((error) => {
              const got = foundSet.has(error.id);
              return (
                <li key={error.id} className={got ? "note found" : "note missed"}>
                  <span className="note-stamp">{got ? "Found" : "Missed"}</span>
                  <p>{error.explanation}</p>
                  <div className="chips">
                    {error.cells.map((cell) => {
                      const host = result.round.sheets.find((sheet) => sheet.id === cell.sheetId);
                      if (!host) return null;
                      return (
                        <span key={cellKey(cell)} className="chip">
                          <small>
                            {host.title} · {labelFor(host, cell)}
                          </small>
                          <mark>{cellValue(host, cell)}</mark>
                        </span>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ol>
        </article>
      </div>
    </div>
  );
}

export function Crib({ crossCheck, onClose }: { crossCheck: boolean; onClose: () => void }) {
  return (
    <aside className="crib">
      <div className="crib-top">
        <strong>Crib sheet</strong>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>
      <p>Line net = quantity × unit price. VAT = 20% of the printed net, to the nearest penny. Sheet total = sum of line grosses.</p>
      {crossCheck && (
        <p>The delivery note wins on quantity and postcode. A mismatch is tapped on the invoice. The note can still have a bad date.</p>
      )}
      <h3>Town areas</h3>
      <div className="prefix-grid">
        {TOWNS.map((town) => (
          <span key={town.name}>
            {town.name} <b>{town.prefix}</b>
          </span>
        ))}
      </div>
      <h3>Catalog SKUs</h3>
      <div className="prefix-grid skus">
        {SKUS.map((sku) => (
          <span key={sku.code}>
            <b>{sku.code}</b> {sku.name}
          </span>
        ))}
      </div>
    </aside>
  );
}
