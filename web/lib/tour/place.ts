/**
 * Where the tour's card goes, and how far the page must scroll, for one lit control.
 * Pure arithmetic, so e2e/tour-place.spec.ts can ask it about every screen size without a
 * browser: the card may never cover the control it is talking about.
 */
export interface Box {
  l: number;
  t: number;
  w: number;
  h: number;
}

export interface PlaceInput {
  vw: number;
  vh: number;
  /** Room taken by the fixed header and the phone's tab bar. */
  top: number;
  bottom: number;
  /** The phone's pinned Run area, when it is on the page and is not the control itself. */
  dock: number;
  /** What is lit, and the part of it that must stay in sight (in viewport coordinates). */
  lit: Box;
  must: Box;
  /** The lit control does not move with the page (the pinned Run button, an open sheet). */
  pinned: boolean;
  phone: boolean;
  cardW: number;
  cardH: number;
  /** Wide blocks (a list, a chart card): never squeeze the card beside them. */
  wide: boolean;
}

export interface Placement {
  mode: 'dock' | 'over' | 'right' | 'below' | 'above' | 'corner';
  x: number;
  y: number;
  w: number;
  /** How far to scroll first (positive = down). The card's place is for AFTER it. */
  scroll: number;
}

const GAP = 14;
/** Between the card and what it marks, beside or above: closer on a short screen. */
export const cardGap = (vh: number) => (vh < 480 ? 8 : GAP);
const MIN_BESIDE = 300;

/** The scroll that puts [t, t+h] inside [from, to]; a block that does not fit aligns its top. */
function into(t: number, h: number, from: number, to: number): number {
  if (h > to - from || t < from) return t - from;
  const over = t + h - to;
  return over > 0 ? over : 0;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function placeCard(i: PlaceInput): Placement {
  const areaT = i.top + 8;
  const { lit, must, cardH } = i;

  if (i.phone) {
    const w = i.vw - 20;
    if (i.pinned) {
      // Above a control in the lower half of the screen; otherwise at the foot of it.
      const above = lit.t - 12 - cardH;
      const foot = i.vh - 10 - cardH;
      const y = lit.t + lit.h + 12 <= foot ? foot : Math.max(8, above);
      return { mode: 'over', x: 10, y, w, scroll: 0 };
    }
    // At the foot, above the tab bar — and above the pinned Run area when both fit.
    const roomy = i.vh - i.bottom - i.dock - 10 - cardH;
    const tight = i.vh - i.bottom - 10 - cardH;
    const y = i.dock > 0 && lit.h <= roomy - GAP - areaT ? roomy : tight;
    const end = y - GAP;
    const scroll = lit.h <= end - areaT ? into(lit.t, lit.h, areaT, end) : fit(i, areaT, end);
    return { mode: 'dock', x: 10, y, w, scroll };
  }

  if (i.pinned) {
    // A control that cannot be scrolled (a pop-up's): wherever the card leaves it uncovered.
    const { cardW: w } = i;
    const spots: Array<[number, number]> = [
      [lit.l + lit.w + 16, lit.t],
      [lit.l - 16 - w, lit.t],
      [must.l, lit.t + lit.h + GAP],
      [must.l, lit.t - GAP - cardH],
      [12, 12],
      [i.vw - w - 12, 12],
      [12, i.vh - cardH - 12],
    ];
    for (const [k, [x0, y0]] of spots.entries()) {
      const x = k === 2 || k === 3 ? clamp(x0, 12, i.vw - w - 12) : x0;
      const y = k < 2 ? clamp(y0, 12, Math.max(12, i.vh - cardH - 12)) : y0;
      const inView = x >= 8 && x + w <= i.vw - 8 && y >= 8 && y + cardH <= i.vh - 8;
      const clear = x >= lit.l + lit.w || x + w <= lit.l || y >= lit.t + lit.h || y + cardH <= lit.t;
      if (inView && clear) return { mode: 'over', x, y, w, scroll: 0 };
    }
    return { mode: 'over', x: 12, y: 12, w, scroll: 0 };
  }

  const areaB = i.vh - i.bottom - 12;
  const room = areaB - areaT;
  // A phone held sideways (390px tall) missed fitting the card under the horizon buttons by
  // 2px and fell to the corner over Short and Medium (2026-12-20): a short screen sits closer.
  const gap = cardGap(i.vh);
  const beside = i.vw - (lit.l + lit.w) - 28;
  if (!i.wide && beside >= MIN_BESIDE && cardH <= room) {
    const scroll = i.pinned ? 0 : into(lit.t, lit.h, areaT, areaB);
    const y = clamp(lit.t - scroll, areaT, areaB - cardH);
    return { mode: 'right', x: lit.l + lit.w + 16, y, w: Math.min(i.cardW, beside), scroll };
  }
  const x = clamp(i.wide ? lit.l : must.l, 12, i.vw - i.cardW - 12);
  if (!i.wide && lit.h + gap + cardH <= room) {
    const scroll = i.pinned ? 0 : into(lit.t, lit.h + gap + cardH, areaT, areaB);
    return { mode: 'below', x, y: lit.t - scroll + lit.h + gap, w: i.cardW, scroll };
  }
  const need = must.t + must.h - lit.t;
  if (Math.min(lit.h, need) + gap + cardH <= room) {
    const from = areaT + cardH + gap;
    const scroll = into(lit.t, lit.h, from, areaB);
    return { mode: 'above', x, y: lit.t - scroll - gap - cardH, w: i.cardW, scroll };
  }
  // A wide card whose whole block does not fit under the card: the card may sit over the
  // block's own heading, just above the part that matters (the chart). Owner, 2026-12-19:
  // step 14's card is a few lines taller than its neighbours, so on a laptop it fell to
  // the corner OVER the chart while 11, 13 and 15 sat above it.
  if (i.wide && must.t > lit.t && must.h + GAP + cardH <= room) {
    const from = areaT + cardH + GAP;
    const scroll = into(must.t, must.h, from, areaB);
    return { mode: 'above', x, y: must.t - scroll - GAP - cardH, w: i.cardW, scroll };
  }
  // A short screen where what matters is small (the four market buttons, on a phone held
  // sideways): scroll it up so the card sits below it, rather than over its lower half.
  const below = areaB - cardH - gap;
  if (!i.wide && !i.pinned && must.h <= below - areaT) {
    return {
      mode: 'corner',
      x: clamp(lit.l + 12, 12, i.vw - i.cardW - 12),
      y: Math.max(areaT, areaB - cardH),
      w: i.cardW,
      scroll: into(must.t, must.h, areaT, below),
    };
  }
  // A short screen: keep what matters at the top and put the card in the lower-left
  // corner, over the oldest part of a chart rather than over today.
  return {
    mode: 'corner',
    x: clamp(lit.l + 12, 12, i.vw - i.cardW - 12),
    y: Math.max(areaT, areaB - cardH),
    w: i.cardW,
    scroll: i.pinned ? 0 : into(must.t, must.h, areaT, areaB),
  };
}

/** A block taller than the free room: show its top if what matters is then in sight. */
function fit(i: PlaceInput, from: number, to: number): number {
  const top = i.lit.t - from;
  return i.must.t + i.must.h - top <= to ? top : into(i.must.t, i.must.h, from, to);
}
