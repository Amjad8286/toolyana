import { useEffect, useRef, useState } from 'react';
import { formatNumber } from '@/lib/calculator/format';
import { formatLength } from './lengths';
import type { RoofResult } from './logic';
import { angleText, sizeText } from './summary';

/** The drawing's height in pixels: fixed, so the card never jumps as the slope changes. */
const HEIGHT = 208;
/** About how wide a character of the 12px labels is, to leave room for them. */
const CHAR_PX = 6.9;

const textClass = 'fill-fg stroke-surface text-xs font-medium';
// A halo in the card's colour keeps a label legible where it crosses a line.
const halo = { strokeWidth: 4, paintOrder: 'stroke', strokeLinejoin: 'round' } as const;

/**
 * The roof triangle, drawn to scale from the eave to the ridge: the run along the bottom, the rise
 * up the right-hand side and the rafter, overhang included, along the slope. Without a building
 * width it draws the slope itself, 12 across. The SVG is laid out in real pixels for the width it
 * has, so the labels stay 12px at any size.
 */
export function RoofDrawing({ result }: { result: RoofResult }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const element = box.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(240, Math.round(entry.contentRect.width)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const { roof, units, ratio } = result;
  const flat = result.band === 'flat';
  const run = roof ? roof.run : 12;
  const over = roof ? roof.overhang : 0;
  const labels = roof
    ? {
        run: `Run ${sizeText(roof.run, units)}`,
        rise: `Rise ${sizeText(roof.rise, units)}`,
        rafter: `Rafter ${formatLength(roof.rafter, units)}`,
      }
    : {
        run: 'Run 12',
        rise: `Rise ${formatNumber(result.pitch, { maxDecimals: 2 })}`,
        rafter: null,
      };

  // Room for the labels: the rise's on the right, the run's below, the rafter's above.
  const padLeft = 14;
  const padRight = (flat ? 0 : labels.rise.length * CHAR_PX + 10) + 14;
  const padTop = 30;
  const padBottom = 30;
  const spanX = run + over;
  const spanY = spanX * ratio;
  const availableX = width - padLeft - padRight;
  const availableY = HEIGHT - padTop - padBottom;
  const scale = spanY > 0 ? Math.min(availableX / spanX, availableY / spanY) : availableX / spanX;
  const drawnX = spanX * scale;
  const drawnY = spanY * scale;
  const left = padLeft + (availableX - drawnX) / 2;
  const bottom = HEIGHT - padBottom - (availableY - drawnY) / 2;

  // SVG y grows downwards. E: the eave's tip; A: the top of the wall; B: under the ridge; C: the ridge.
  const E = { x: left, y: bottom };
  const A = { x: left + over * scale, y: bottom - over * ratio * scale };
  const B = { x: left + drawnX, y: A.y };
  const C = { x: B.x, y: bottom - drawnY };

  const theta = Math.atan(ratio);
  const arc = Math.min(28, (B.x - A.x) * 0.45);
  const arcEnd = { x: A.x + arc * Math.cos(theta), y: A.y - arc * Math.sin(theta) };
  // A flat roof's "Flat" goes at the far end, clear of the rafter's label in the middle.
  const angleAt = flat
    ? { x: B.x, y: A.y - 8, anchor: 'end' as const }
    : {
        x: A.x + (arc + 6) * Math.cos(theta / 2),
        y: Math.min(A.y - (arc + 6) * Math.sin(theta / 2) + 4, A.y - 5),
        anchor: 'start' as const,
      };

  // The rafter's label sits off the middle of the slope, on the outside.
  const middle = { x: (E.x + C.x) / 2, y: (E.y + C.y) / 2 };
  const rafterWidth = (labels.rafter?.length ?? 0) * CHAR_PX;
  const rafterAt = flat
    ? { x: middle.x, y: middle.y - 10, anchor: 'middle' as const }
    : {
        x: Math.max(rafterWidth + 4, middle.x - 10 * Math.sin(theta)),
        y: middle.y - 10 * Math.cos(theta) + (theta > Math.PI / 4 ? 4 : 0),
        anchor: 'end' as const,
      };

  const description = roof
    ? `Roof triangle, to scale: a run of ${sizeText(roof.run, units)} and a rise of ${sizeText(roof.rise, units)}, with a ${formatLength(roof.rafter, units)} rafter at ${angleText(result.angle)}.`
    : `The slope, to scale: a rise of ${formatNumber(result.pitch, { maxDecimals: 2 })} for every 12 across, at ${angleText(result.angle)}.`;

  const caption = !roof
    ? 'The slope, drawn to scale. Add the building’s width for the real sizes.'
    : roof.shape === 'gable'
      ? 'One side of the gable, drawn to scale: the rafter runs from the eave to the ridge.'
      : 'The roof, drawn to scale, from the low eave to the top of the high wall.';

  return (
    <figure>
      <div ref={box}>
        <svg
          role="img"
          aria-label={description}
          width="100%"
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          preserveAspectRatio="xMidYMid meet"
          className="block overflow-visible"
        >
          {!flat && (
            <polygon
              points={`${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`}
              className="fill-accent-soft"
              opacity={0.7}
            />
          )}
          <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} strokeWidth={1.5} className="stroke-fg-muted" />
          {!flat && (
            <line
              x1={B.x}
              y1={B.y}
              x2={C.x}
              y2={C.y}
              strokeWidth={1.5}
              strokeDasharray="4 3"
              className="stroke-fg-subtle"
            />
          )}
          {/* The wall's top: where the overhang starts. */}
          <line
            x1={A.x}
            y1={A.y - 5}
            x2={A.x}
            y2={A.y + 9}
            strokeWidth={1.5}
            className="stroke-fg-muted"
          />
          <line
            x1={E.x}
            y1={E.y}
            x2={C.x}
            y2={C.y}
            strokeWidth={3}
            strokeLinecap="round"
            className="stroke-accent"
          />
          {!flat && arc > 4 && (
            <path
              d={`M ${A.x + arc} ${A.y} A ${arc} ${arc} 0 0 0 ${arcEnd.x} ${arcEnd.y}`}
              fill="none"
              strokeWidth={1.5}
              className="stroke-accent"
            />
          )}

          <text
            x={(A.x + B.x) / 2}
            y={A.y + 22}
            textAnchor="middle"
            className={textClass}
            {...halo}
          >
            {labels.run}
          </text>
          {!flat && (
            <text x={B.x + 8} y={(B.y + C.y) / 2 + 4} className={textClass} {...halo}>
              {labels.rise}
            </text>
          )}
          {labels.rafter && (
            <text
              x={rafterAt.x}
              y={rafterAt.y}
              textAnchor={rafterAt.anchor}
              className={textClass}
              {...halo}
            >
              {labels.rafter}
            </text>
          )}
          <text
            x={angleAt.x}
            y={angleAt.y}
            textAnchor={angleAt.anchor}
            className={textClass}
            {...halo}
          >
            {flat ? 'Flat' : angleText(result.angle)}
          </text>
        </svg>
      </div>
      <figcaption className="mt-1 text-xs leading-5 text-fg-subtle">{caption}</figcaption>
    </figure>
  );
}
