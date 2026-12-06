import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import type { CellRef, Sheet } from "../types";
import { cellKey } from "../types";

export function SheetTable({
  sheet,
  found,
  badCell,
  shake,
  onCell,
  onHover,
}: {
  sheet: Sheet;
  found: Set<string>;
  badCell: string | null;
  shake: boolean;
  onCell: (ref: CellRef, event: ReactMouseEvent) => void;
  onHover?: (hover: { x: number; y: number; label: string; text: string } | null) => void;
}) {
  function hover(event: ReactPointerEvent, label: string, text: string) {
    if (!onHover || event.pointerType !== "mouse") return;
    onHover({ x: event.clientX, y: event.clientY, label, text });
  }

  return (
    <article className={shake ? "paper sheet-paper shake" : "paper sheet-paper"}>
      <header className="paper-head">
        <h2>{sheet.title}</h2>
        <span className="ribbon">{sheet.ribbon}</span>
      </header>
      <div className="scroller">
        <table>
          <thead>
            <tr>
              {sheet.columns.map((column, index) => (
                <th
                  key={column.key}
                  className={`${index === 0 ? "sticky" : ""} ${column.clickable ? "" : "clip"}`.trim()}
                  style={{ textAlign: column.align }}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((row, rowIndex) => (
              <tr key={`${sheet.id}-${rowIndex}`}>
                {sheet.columns.map((column, index) => {
                  const ref: CellRef = { sheetId: sheet.id, row: rowIndex, col: column.key };
                  const key = cellKey(ref);
                  const value = row[column.key] ?? "";
                  const sticky = index === 0 ? "sticky" : "";
                  const align = column.align === "right" ? "num" : "";
                  const clip = column.clickable ? "" : "clip";
                  if (!column.clickable) {
                    return (
                      <td key={column.key} className={`${sticky} ${align} ${clip} context-cell`}>
                        <span
                          className="context"
                          onPointerMove={(event) => hover(event, column.label, value)}
                          onPointerLeave={() => onHover?.(null)}
                        >
                          {value}
                        </span>
                      </td>
                    );
                  }
                  return (
                    <td key={column.key} className={`${sticky} ${align}`}>
                      <button
                        type="button"
                        className={`cell-btn${found.has(key) ? " is-found" : ""}${badCell === key ? " is-bad" : ""}`}
                        onClick={(event) => onCell(ref, event)}
                        onPointerMove={(event) => hover(event, column.label, value)}
                        onPointerLeave={() => onHover?.(null)}
                      >
                        {found.has(key) && <span className="tick">✓</span>}
                        <span>{value}</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sheet.footer && (
        <div className="total-bar">
          <span>{sheet.footer.label}</span>
          <button
            type="button"
            className={`cell-btn total-btn${found.has(cellKey({ sheetId: sheet.id, row: -1, col: sheet.footer.col })) ? " is-found" : ""}${badCell === cellKey({ sheetId: sheet.id, row: -1, col: sheet.footer.col }) ? " is-bad" : ""}`}
            onClick={(event) => onCell({ sheetId: sheet.id, row: -1, col: sheet.footer!.col }, event)}
            onPointerMove={(event) => hover(event, sheet.footer!.label, sheet.footer!.value)}
            onPointerLeave={() => onHover?.(null)}
          >
            {sheet.footer.value}
          </button>
        </div>
      )}
    </article>
  );
}
