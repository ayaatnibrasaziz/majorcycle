'use client';

import { useLayoutEffect, useRef, useState } from 'react';

import { INK } from '@/lib/ink';
import type { DrawnMove } from '@/lib/watchlist/moves';
import { dayToDate } from '@/lib/watchlist/moves';
import { fallen, monthYear, risen, sizeStep, term } from '@/lib/watchlist/words';

/** The element's own width, so text in a drawing is never stretched or shrunk. */
export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(Math.floor(el.clientWidth));
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, width];
}

const BAR_TOP = 20;
const BAR_ROOM = 100;
const LABEL_W = 58;

/**
 * The biggest falls (hanging down) or rises (standing up), oldest first, with the setting
 * drawn across them. Rises run from +10% to +41,000%, so their heights are squeezed.
 */
export function SizeBars({
  moves,
  mode,
  least,
  nowSize,
  picked,
  onPick,
}: {
  moves: readonly DrawnMove[];
  mode: 'falls' | 'rises';
  least: number;
  /** Where the stock stands today: the height of the "Now" bar. */
  nowSize: number;
  picked: number;
  onPick: (i: number) => void;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const down = mode === 'falls';
  const room = Math.max(0, width - LABEL_W - 3);
  const slot = Math.min(44, room / moves.length);
  const bar = Math.min(26, slot * 0.7);
  const value = (m: DrawnMove) => (m.open ? nowSize : m.size);
  const most = Math.max(least, 0.25, ...moves.map(value));
  const tall = (v: number) => (down ? v / most : Math.log10(1 + v) / Math.log10(1 + most)) * BAR_ROOM;
  const base = BAR_TOP + BAR_ROOM;
  const line = down ? BAR_TOP + tall(least) : base - tall(least);
  const height = down ? base + 6 : base + 20;
  const textY = down ? 12 : base + 15;
  const nowAt = moves.findIndex((m) => m.open);
  const x = (i: number) => 3 + i * slot + (slot - bar) / 2;
  const nowX = Math.min(x(nowAt) + bar / 2, room - 12);

  return (
    <div
      ref={ref}
      className="wl-bars"
      data-size-bars
      role="img"
      aria-label={`${moves.length} ${down ? 'falls' : 'rises'}, oldest first. Use the arrows below to go through them.`}
      onClick={(e) => {
        const at = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - 3) / slot);
        if (at < moves.length + 1) onPick(Math.max(0, Math.min(moves.length - 1, at)));
      }}
    >
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          {moves.map((m, i) => {
            const h = Math.max(3, tall(value(m)));
            const y = down ? BAR_TOP : base - h;
            const reached = value(m) >= least - 1e-9;
            const tone = m.open ? 'now' : `${down ? 'down' : 'up'}${reached ? '' : '-pale'}`;
            return (
              <g key={m.from + m.open}>
                <rect x={x(i)} y={y} width={bar} height={h} rx={3} className={`wl-bar wl-bar--${tone}`} />
                {i === picked && (
                  <rect x={x(i) - 2.5} y={y - 2.5} width={bar + 5} height={h + 5} rx={5} className="wl-bar-picked" data-picked-bar />
                )}
              </g>
            );
          })}
          <line x1={0} x2={room + 3} y1={line} y2={line} className="wl-bar-line" />
          <rect x={room + 3} y={line - 11} width={LABEL_W} height={22} rx={4} className="wl-bar-tag" />
          <text x={room + 3 + LABEL_W / 2} y={line + 4} textAnchor="middle" className="wl-bar-tag-text">
            {down ? '−' : '+'}
            {sizeStep(least, down)}
          </text>
          {(nowAt < 0 || nowX > 62) && (
            <text x={3} y={textY} className="wl-axis">
              {moves[0]!.from.slice(0, 4)}
            </text>
          )}
          {nowAt >= 0 && (
            <text x={Math.max(14, nowX)} y={textY} textAnchor="middle" className="wl-now">
              Now
            </text>
          )}
        </svg>
      )}
    </div>
  );
}

function niceStep(top: number): number {
  const raw = top / 3;
  const unit = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((k) => k * unit).find((s) => s >= raw)!;
}

const H = 210;
const AXIS_W = 50;

/** One fall and the way back, or one rise, on the stock's own prices. */
export function MoveChart({ move, mode, label }: { move: DrawnMove; mode: 'falls' | 'rises'; label: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  return (
    <div ref={ref} className="wl-chart" role="img" aria-label={label} data-move-chart>
      {width > 0 && <Drawing move={move} down={mode === 'falls'} width={width} />}
    </div>
  );
}

/**
 * Where the low's label goes: just under the dot, or, for a low near the foot of the
 * drawing, the nearest place above it that the price line does not run through. Where
 * every place is crossed, the least crossed one; its pale outline keeps it readable.
 */
function clearSpot(
  line: readonly (readonly [number, number])[],
  dot: { x: number; y: number; w: number },
  room: { left: number; right: number; top: number; bottom: number },
): { x: number; y: number } {
  const half = dot.w / 2;
  const fit = (v: number) => Math.min(Math.max(v, room.left + half), room.right - half);
  const crossings = (cx: number, base: number) =>
    line.filter(([ax, ay], i) => {
      const [bx, by] = line[i + 1] ?? [ax, ay];
      if (bx < cx - half - 3 || ax > cx + half + 3) return false;
      return Math.max(ay, by) > base - 13 && Math.min(ay, by) < base + 4;
    }).length;
  let best = { x: fit(dot.x), y: Math.min(dot.y + 17, room.bottom) };
  let fewest = dot.y + 17 <= room.bottom ? crossings(best.x, best.y) : Infinity;
  for (let base = dot.y - 11; fewest > 0 && base > room.top + 12; base -= 4) {
    for (const dx of [0, half / 2, -half / 2, half, -half, dot.w, -dot.w]) {
      const cx = fit(dot.x + dx);
      const n = crossings(cx, base);
      if (n < fewest) [best, fewest] = [{ x: cx, y: base }, n];
      if (n === 0) break;
    }
  }
  return best;
}

/** How far above its old high the line runs once a fall is over. */
const AFTER_MAX = 1.4;

/**
 * The line up to the first moment, after the fall, that it reaches `cap`. Some prices rose
 * tenfold within weeks of getting back; drawn in full, that rise squashed the fall this
 * drawing is about into a flat strip.
 */
function upTo({ d, c, b }: DrawnMove, cap: number): { d: number[]; c: number[] } {
  const over = c.findIndex((v, i) => i > b && v > cap);
  if (over < 0) return { d, c };
  const [d0, c0] = [d[over - 1]!, c[over - 1]!];
  const part = Math.max(0, Math.min(1, (cap - c0) / (c[over]! - c0)));
  return { d: [...d.slice(0, over), d0 + part * (d[over]! - d0)], c: [...c.slice(0, over), Math.min(cap, c[over]!)] };
}

function Drawing({ move, down, width }: { move: DrawnMove; down: boolean; width: number }) {
  const { a, m, b } = move;
  const { d, c } = down ? upTo(move, move.level * AFTER_MAX) : move;
  const plotW = width - AXIS_W;
  const plotH = H - 24;
  const span = Math.max(1, d.at(-1)!);
  // Room above the line for the time pill.
  const top = c.reduce((x, v) => Math.max(x, v), move.level) * 1.22;
  const px = (day: number) => 6 + (day / span) * (plotW - 13);
  const x = (i: number) => px(d[i]!);
  const y = (v: number) => 8 + (1 - v / top) * (plotH - 8);
  const at = (i: number) => `${x(i).toFixed(1)} ${y(c[i]!).toFixed(1)}`;
  const path = c.map((_, i) => `${i ? 'L' : 'M'}${at(i)}`).join('');

  const step = niceStep(top);
  const places = step < 0.1 ? 3 : step < 1 ? 2 : step % 1 ? 1 : 0;
  const prices: number[] = [];
  for (let v = 0; v < top * 0.99; v += step) prices.push(v);

  // Years where they fit; months when the whole drawing sits inside one or two years.
  const t0 = Date.parse(move.start) / 86_400_000;
  const y0 = Number(move.start.slice(0, 4));
  const y1 = Number(dayToDate(t0 + span).slice(0, 4));
  const every = Math.max(1, Math.ceil((y1 - y0) / Math.max(2, Math.floor(plotW / 64))));
  const years: { at: number; text: string }[] = [];
  for (let q = y0 + 1; q <= y1; q += every) {
    const p = px(Date.parse(`${q}-01-01`) / 86_400_000 - t0);
    if (p > 18 && p < plotW - 18) years.push({ at: p, text: String(q) });
  }
  const months =
    years.length > 0
      ? []
      : [0.16, 0.84].map((f) => ({ at: 6 + f * (plotW - 13), text: monthYear(dayToDate(t0 + f * span)) }));
  if (months.length === 2 && months[0]!.text === months[1]!.text) {
    months.splice(0, 2, { at: plotW / 2, text: months[0]!.text });
  }

  const xa = x(a);
  const xb = x(b);
  const level = y(move.level);
  const inside = c
    .slice(a, b + 1)
    .map((v, i) => `L${x(i + a).toFixed(1)} ${(down ? Math.max(y(v), level) : y(v)).toFixed(1)}`)
    .join('');

  const low = down ? m : a;
  const lowText = down ? fallen(move.size) : 'low';
  const lowAt = clearSpot(
    c.map((_, i) => [x(i), y(c[i]!)] as const),
    { x: x(low), y: y(c[low]!), w: lowText.length * 7.2 + 4 },
    { left: 2, right: plotW - 2, top: down ? level + 6 : 34, bottom: plotH - 4 },
  );
  const long = down ? `${term(move.days)} ${move.open ? 'so far' : 'to get back'}` : `${risen(move.size)} in ${term(move.days)}`;
  const wide = (t: string) => t.length * 7 + 22;
  // The short form when the long one would not fit between the two dots; and always left of
  // the day it got back, because the price climbs over the old high from there.
  const pill = down && wide(long) + 16 > xb - xa ? term(move.days) : long;
  const pillW = wide(pill);
  const centre = down && !move.open ? Math.min((xa + xb) / 2, xb - 10 - pillW / 2) : (xa + xb) / 2;
  const pillX = Math.max(pillW / 2 + 1, Math.min(plotW - pillW / 2 - 1, centre));
  const pillY = down ? Math.max(14, level - 21) : 15;

  return (
    <svg width={width} height={H} aria-hidden="true">
      {prices.map((v) => (
        <g key={v}>
          <line x1={0} x2={plotW} y1={y(v)} y2={y(v)} className="wl-grid" />
          <text x={plotW + 7} y={y(v) + 4} className="wl-axis">
            {v >= 100_000
              ? `${v / 1000}K`
              : v.toLocaleString('en-US', { minimumFractionDigits: v ? places : 0, maximumFractionDigits: places })}
          </text>
        </g>
      ))}
      {years.map((q) => (
        <line key={q.text} x1={q.at} x2={q.at} y1={0} y2={plotH} className="wl-grid" />
      ))}
      {[...years, ...months].map((q) => (
        <text key={q.text} x={q.at} y={H - 5} textAnchor="middle" className="wl-axis">
          {q.text}
        </text>
      ))}
      <path d={`M${xa} ${down ? level : y(c[a]!)}${inside}L${xb} ${down ? level : y(c[a]!)}Z`} className={down ? 'wl-area-down' : 'wl-area-up'} />
      <path d={path} className="wl-price" />
      <line x1={plotW} x2={plotW} y1={0} y2={plotH} className="wl-edge" />
      <line x1={0} x2={plotW} y1={plotH} y2={plotH} className="wl-edge" />
      {down ? (
        <>
          <line x1={xa} x2={xb} y1={level} y2={level} className="wl-old-high" />
          <circle cx={xa} cy={level} r={5} className="wl-dot-open" />
          {!move.open && <circle cx={xb} cy={level} r={5} className="wl-dot-back" />}
          <circle cx={x(m)} cy={y(c[m]!)} r={4} fill={INK.down} stroke="#fff" strokeWidth={1.5} />
          <text x={lowAt.x} y={lowAt.y} textAnchor="middle" className="wl-low" fill={INK.down}>
            {lowText}
          </text>
        </>
      ) : (
        <>
          <circle cx={xa} cy={y(c[a]!)} r={5} fill="#fff" stroke={INK.up} strokeWidth={2.5} />
          <circle cx={xb} cy={y(move.level)} r={5} fill={INK.up} stroke="#fff" strokeWidth={1.5} />
          <text x={lowAt.x} y={lowAt.y} textAnchor="middle" className="wl-axis">
            {lowText}
          </text>
        </>
      )}
      <rect x={pillX - pillW / 2} y={pillY - 12} width={pillW} height={24} rx={12} className={down ? 'wl-pill-down' : 'wl-pill-up'} />
      <text x={pillX} y={pillY + 4} textAnchor="middle" className="wl-pill-text">
        {pill}
      </text>
    </svg>
  );
}

/** The last 12 months, as a shape. */
export function Spark({ values }: { values: readonly number[] }) {
  if (values.length < 2) return null;
  const lo = values.reduce((a, b) => Math.min(a, b));
  const hi = values.reduce((a, b) => Math.max(a, b));
  const y = (v: number) => (hi > lo ? 2 + (1 - (v - lo) / (hi - lo)) * 24 : 14);
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * 46).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  return (
    <svg viewBox="0 0 46 28" width={46} height={28} aria-hidden="true">
      <path d={path} className="wl-spark-line" />
    </svg>
  );
}
