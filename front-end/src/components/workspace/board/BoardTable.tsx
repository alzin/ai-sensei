import { useMemo } from "react";
import { useBoardPieces } from "@/hooks/useBoardPieces";
import { useElementWidth } from "@/hooks/useElementWidth";
import { useSpokenPiece } from "@/hooks/useSpokenPiece";
import { writingDirection, type TableBlock } from "@/lib/board/blocks";
import { seedFrom, sketchLine } from "@/lib/board/handDrawn";
import { cx } from "@/lib/uiClasses";
import {
  table,
  tableCell,
  tableHead,
  tableRow,
  tableRowMarked,
  tableRowSpoken,
  tableRule,
  tableWrap
} from "@/styles/components/workspace/board";
import { BoardHeading, HEADING_MS } from "./BoardHeading";
import { Sketch, Written } from "./Sketch";

const ROW_MS = 1100;
const CELL_MS = 170;

export function BoardTable({ block }: { block: TableBlock }) {
  const start = block.heading ? HEADING_MS : 0;
  const shown = useBoardPieces(block.id, block.rows.length, ROW_MS, start + block.columns.length * CELL_MS);
  const spoken = useSpokenPiece(block.id, shown);
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const rule = useMemo(
    () => sketchLine(3, 5, Math.max(4, width - 3), 5, seedFrom(block.columns.join()), 3),
    [block.columns, width]
  );
  return (
    <>
      <BoardHeading text={block.heading} />
      <div ref={ref} className={tableWrap} dir={writingDirection([...block.columns, ...block.rows.flat()])}>
        <table className={table}>
          <thead>
            <tr>
              {block.columns.map((column, index) => (
                <th key={index} scope="col" className={tableHead}>
                  <Written text={column} delayMs={start + index * CELL_MS} />
                </th>
              ))}
            </tr>
            <tr aria-hidden>
              <td colSpan={block.columns.length} className="p-0">
                {width > 0 ? (
                  <Sketch strokes={rule} width={width} height={10} delayMs={start + 200} className={tableRule} />
                ) : null}
              </td>
            </tr>
          </thead>
          <tbody>
            {block.rows.slice(0, shown).map((row, rowIndex) => {
              const delay = rowIndex === 0 ? start + block.columns.length * CELL_MS : 0;
              return (
                <tr
                  key={rowIndex}
                  className={cx(
                    tableRow,
                    rowIndex === block.highlightedRow && tableRowMarked,
                    rowIndex === spoken && tableRowSpoken
                  )}
                >
                  {row.map((cell, column) => (
                    <td key={column} className={cx(tableCell, column === 0 && "font-bold", rowIndex === 0 && "border-t-0")}>
                      <Written text={cell} delayMs={delay + column * CELL_MS} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
