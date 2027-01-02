import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useBoardPieces } from "@/hooks/useBoardPieces";
import { useElementWidth } from "@/hooks/useElementWidth";
import type { GraphBlock } from "@/lib/board/blocks";
import { drawingScale } from "@/lib/board/drawingScale";
import { compileFormula, writtenFormula } from "@/lib/board/expression";
import {
  across,
  curveSegments,
  formatValue,
  heightsWorthShowing,
  niceScale,
  plotArea,
  sampleFormula,
  upward,
  type PlotArea,
  type Scale
} from "@/lib/board/graphLayout";
import { inkBar, inkCurve, inkDot, seedFrom, sketchLine, sketchRect } from "@/lib/board/handDrawn";
import { startAfter } from "@/lib/board/timing";
import { cx } from "@/lib/uiClasses";
import {
  graph,
  graphAxisName,
  graphBar,
  graphBarMarked,
  graphFormula,
  graphInk,
  graphName,
  graphTick,
  graphValue
} from "@/styles/components/workspace/board";
import { BoardHeading, HEADING_MS } from "./BoardHeading";
import { DrawingFrame } from "./DrawingFrame";
import { SketchPaths, Written } from "./Sketch";

const WIDEST = 680;
const NARROWEST = 280;
const POINT_MS = 850;
const LABELS_ALL_UP_TO = 6;
const LABEL_LETTER_WIDTH = 7.5;

interface PlotProps {
  block: GraphBlock;
  width: number;
  height: number;
  start: number;
}

function withUnit(value: number, unit: string): string {
  return unit ? `${formatValue(value)} ${unit}` : formatValue(value);
}

function within(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function Heights({ scale, area }: { scale: Scale; area: PlotArea }) {
  return (
    <>
      {scale.ticks.map((tick) => {
        const y = upward(tick, scale, area);
        return (
          <g key={tick}>
            <line x1={area.left} x2={area.left + area.width} y1={y} y2={y} className="stroke-line" strokeWidth={1} />
            <text x={area.left - 8} y={y + 4} textAnchor="end" className={graphTick}>
              {formatValue(tick)}
            </text>
          </g>
        );
      })}
    </>
  );
}

function AxisNames({ block, area, height }: { block: GraphBlock; area: PlotArea; height: number }) {
  return (
    <>
      {block.yLabel ? (
        <text x={4} y={12} className={graphAxisName}>
          {block.yLabel}
        </text>
      ) : null}
      {block.xLabel ? (
        <text x={area.left + area.width / 2} y={height - 4} textAnchor="middle" className={graphAxisName}>
          {block.xLabel}
        </text>
      ) : null}
    </>
  );
}

function ValuePlot({ block, width, height, start }: PlotProps) {
  const { t } = useTranslation();
  const area = plotArea(width, height);
  const { values, labels } = block;
  const count = values.length;
  const shown = useBoardPieces(block.id, count, POINT_MS, start);
  const bars = block.graph === "bar";
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  const scale = bars ? niceScale(Math.min(0, lowest), Math.max(0, highest), 4) : niceScale(lowest, highest, 4);
  const floor = upward(bars ? 0 : scale.min, scale, area);
  const slot = area.width / count;
  const barWidth = Math.min(56, slot * 0.62);
  const letters = Math.max(3, Math.floor(slot / LABEL_LETTER_WIDTH));
  const seed = seedFrom(block.id);
  const centre = (index: number) => area.left + slot * (index + 0.5);
  const valueShown = (index: number) =>
    index === block.highlighted ||
    (bars ? count <= LABELS_ALL_UP_TO || values[index] === highest : index === 0 || index === count - 1);
  const axes = useMemo(
    () => [
      ...sketchLine(area.left, floor, area.left + area.width, floor, seed),
      ...sketchLine(area.left, area.top, area.left, area.top + area.height, seed + 3)
    ],
    [area.left, area.top, area.width, area.height, floor, seed]
  );
  const title = block.heading || t("board.graphData");

  return (
    <>
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={title} className="mx-auto block overflow-visible">
        <Heights scale={scale} area={area} />
        <g className="text-night">
          <SketchPaths strokes={axes} delayMs={start} />
        </g>
        {values.slice(0, shown).map((value, index) => {
          const delay = index === 0 ? start + 300 : 0;
          const x = centre(index);
          const y = upward(value, scale, area);
          const important = index === block.highlighted;
          const label = labels[index]!;
          return (
            <g key={index}>
              <title>{`${label}: ${withUnit(value, block.unit)}`}</title>
              {bars ? (
                <>
                  <g className={important ? graphBarMarked : graphBar}>
                    <SketchPaths strokes={[inkBar(x, floor, y, barWidth)]} delayMs={delay} />
                  </g>
                  <g className="text-night">
                    <SketchPaths
                      strokes={sketchRect(x - barWidth / 2, Math.min(y, floor), barWidth, Math.max(1, Math.abs(floor - y)), seed + index)}
                      delayMs={delay + 320}
                      gapMs={60}
                    />
                  </g>
                </>
              ) : (
                <g className={graphInk}>
                  {index > 0 ? (
                    <SketchPaths
                      strokes={sketchLine(centre(index - 1), upward(values[index - 1]!, scale, area), x, y, seed + index, 2.5)}
                      delayMs={delay}
                    />
                  ) : null}
                  <SketchPaths strokes={[inkDot(x, y, important ? 15 : 10)]} delayMs={delay + 200} />
                </g>
              )}
              {valueShown(index) ? (
                <text x={x} y={value < 0 ? y + 17 : y - 9} textAnchor="middle" className={graphValue} style={startAfter(delay + 480)}>
                  {withUnit(value, block.unit)}
                </text>
              ) : null}
              <text
                x={x}
                y={area.top + area.height + 20}
                textAnchor="middle"
                className={cx(graphName, "animate-board-appear")}
                style={startAfter(delay)}
              >
                {label.length > letters ? `${label.slice(0, letters - 1)}…` : label}
              </text>
            </g>
          );
        })}
        <AxisNames block={block} area={area} height={height} />
      </svg>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {labels.map((label, index) => (
            <tr key={index}>
              <th scope="row">{label}</th>
              <td>{withUnit(values[index]!, block.unit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function FormulaPlot({ block, width, height, start }: PlotProps) {
  const clip = `plot-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const area = plotArea(width, height);
  const plot = useMemo(() => {
    const formula = compileFormula(block.expression);
    if (!formula) return null;
    const points = sampleFormula(formula, block.from, block.to);
    const worth = heightsWorthShowing(points);
    if (!worth) return null;
    const heights = niceScale(worth[0], worth[1], 4);
    const reach: Scale = {
      min: block.from,
      max: block.to,
      ticks: niceScale(block.from, block.to, 6).ticks.filter((tick) => tick >= block.from && tick <= block.to)
    };
    return { heights, reach, segments: curveSegments(points, heights) };
  }, [block.expression, block.from, block.to]);
  const seed = seedFrom(block.id);
  if (!plot) return null;

  const { heights, reach, segments } = plot;
  const zeroY = upward(within(0, heights.min, heights.max), heights, area);
  const zeroX = across(within(0, reach.min, reach.max), reach, area);
  const axes = [
    ...sketchLine(area.left, zeroY, area.left + area.width, zeroY, seed),
    ...sketchLine(zeroX, area.top, zeroX, area.top + area.height, seed + 3)
  ];
  const curves = segments.map((segment) =>
    inkCurve(segment.map((point) => [across(point.x, reach, area), upward(point.y, heights, area)]))
  );

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role="img"
      aria-label={writtenFormula(block.expression)}
      className="mx-auto block overflow-visible"
    >
      <defs>
        <clipPath id={clip}>
          <rect x={area.left} y={area.top - 2} width={area.width} height={area.height + 4} />
        </clipPath>
      </defs>
      <Heights scale={heights} area={area} />
      {reach.ticks.map((tick) => (
        <text key={tick} x={across(tick, reach, area)} y={area.top + area.height + 18} textAnchor="middle" className={graphTick}>
          {formatValue(tick)}
        </text>
      ))}
      <g className="text-night">
        <SketchPaths strokes={axes} delayMs={start} />
      </g>
      <g className={graphInk} clipPath={`url(#${clip})`}>
        <SketchPaths strokes={curves} delayMs={start + 500} gapMs={450} drawMs={1500} />
      </g>
      <AxisNames block={block} area={area} height={height} />
    </svg>
  );
}

export function BoardGraph({ block }: { block: GraphBlock }) {
  const [ref, measured] = useElementWidth<HTMLDivElement>();
  const width = within(measured, NARROWEST, WIDEST);
  const height = Math.round(within(width * 0.56, 220, 320));
  const start = block.heading ? HEADING_MS : 0;
  const Plot = block.graph === "function" ? FormulaPlot : ValuePlot;
  return (
    <>
      <BoardHeading text={block.heading} />
      {block.graph === "function" ? (
        <p className={graphFormula} dir="ltr">
          <Written text={writtenFormula(block.expression)} delayMs={start + 300} plain />
        </p>
      ) : null}
      <div ref={ref} className={graph}>
        {measured > 0 ? (
          <DrawingFrame width={width} height={height} scale={drawingScale(width, measured)}>
            <Plot block={block} width={width} height={height} start={start} />
          </DrawingFrame>
        ) : null}
      </div>
    </>
  );
}
