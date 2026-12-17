import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

import { SHELL_DESKTOP_MIN_PX } from '@/lib/shell';
import { placeCard, type Box, type Placement } from '@/lib/tour/place';

import { EMPTY_PAGE, isNarrow, targetOf, type PageState, type Target } from './steps';

/**
 * The tour's eyes and hands: on every frame it reads the page, keeps the ring on the lit
 * control, scrolls it into view and places the card beside it. One loop, written straight
 * to the elements' styles, so nothing flickers through a React render.
 */
export type Trouble = 'run' | 'example' | 'slow' | 'nochart' | null;

/** How long a page may take before the card says so, and a stock may be without a chart. */
const SLOW_MS = 12_000;
const NO_CHART_MS = 3_000;
const SCROLL_MS = 480;
const GLIDE_MS = 520;
const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'];

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel);
/** The first match the reader can actually see: a table and its cards are both in the page. */
function visible(sel: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(sel)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
  }
  return null;
}
const num = (v: string | undefined) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { l: r.left, t: r.top, w: r.width, h: r.height };
};
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** A wide table scrolls sideways in its own box: show the column to press, or its beginning. */
function bringColumn(lit: HTMLElement, aim: Target | null) {
  const strip = lit.querySelector<HTMLElement>('.results-table-wrap');
  if (!strip || strip.clientWidth === 0) return;
  const column = aim?.press ? strip.querySelector(aim.press) : null;
  const over = column ? column.getBoundingClientRect().right - strip.getBoundingClientRect().right : 0;
  strip.scrollLeft = column ? strip.scrollLeft + Math.max(0, over) : 0;
}
function paint(el: HTMLElement, b: Box) {
  el.style.left = `${b.l}px`;
  el.style.top = `${b.t}px`;
  el.style.width = `${b.w}px`;
  el.style.height = `${b.h}px`;
}

export function useStage({
  root,
  ring,
  press,
  card,
  target,
  nudge,
  off,
  spot,
  step,
  running,
  trouble,
  cardKey,
  onTrouble,
  onLost,
}: {
  root: RefObject<HTMLDivElement | null>;
  ring: RefObject<HTMLDivElement | null>;
  press: RefObject<HTMLDivElement | null>;
  card: RefObject<HTMLDivElement | null>;
  /** Written here, read by `useOnlyTheLitControl`: what answers a press right now. */
  target: RefObject<Target | null>;
  /** Bumped by a press outside the lit control: bring it back into view. */
  nudge: RefObject<number>;
  /** A full window is up: nothing on the page is lit. */
  off: boolean;
  spot: boolean;
  step: number;
  running: boolean;
  trouble: Trouble;
  /** Changes whenever the card's words do; `placed` echoes it once the card is in place. */
  cardKey: string;
  onTrouble: (t: Trouble) => void;
  /** The Account row never appeared: give the page back. */
  onLost: () => void;
}) {
  const ringBox = useRef<Box | null>(null);
  const [page, setPage] = useState<PageState>(EMPTY_PAGE);
  const [placed, setPlaced] = useState('');

  const key = useRef(cardKey);
  useLayoutEffect(() => {
    key.current = cardKey;
  }, [cardKey]);

  // Step 14 opens on the falls, and on the recoveries when it is reached back from step 15.
  const cameFrom = useRef(step);
  const wish = useRef<'drawdown' | 'profit' | null>(null);
  useEffect(() => {
    wish.current = step === 14 ? (cameFrom.current === 15 ? 'profit' : 'drawdown') : null;
    cameFrom.current = step;
  }, [step]);

  useEffect(() => {
    if (off) return;
    const html = document.documentElement;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const started = performance.now();
    let frame = 0;
    let shown = '';
    let state = '';
    let layout = { step: '', all: '' };
    let userMoved = false;
    let tries = 0;
    let place: Placement | null = null;
    let scroll: { from: number; to: number; at: number } | null = null;
    let glide: { from: Box | null; at: number; to: string } = { from: null, at: 0, to: '' };
    let pressedAt = 0;
    let noChartSince = 0;
    let seenAt = started;
    let nudged = nudge.current;

    /** Press one of the page's own buttons for the reader (a tab, Max), 3 a second at most. */
    const tap = (sel: string) => {
      const t = performance.now();
      if (t - pressedAt < 350) return;
      pressedAt = t;
      $(sel)?.click();
    };

    const readPage = (now: number): PageState => {
      const dd = $('[data-drawdown-card]');
      let chart: PageState['chart'] = 'wait';
      if (step >= 10 && !spot) {
        const loading = $('[data-drawdown-wait="loading"]');
        if (dd) chart = 'ok';
        else if ($('[data-drawdown-wait="failed"]')) chart = 'none';
        else if (loading || !$('#tab-cycle')) {
          noChartSince = 0;
          // Not a stock page at all: it was refused, or is not covered.
          if (!loading && now - started > SLOW_MS) chart = 'none';
        } else {
          noChartSince ||= now;
          if (now - noChartSince > NO_CHART_MS) chart = 'none';
        }
      }
      const sheet = $('[data-filter-sheet][data-state="open"]');
      const sort = sheet?.querySelector<HTMLSelectElement>('.rf-select')?.value;
      return {
        ready: false,
        narrow: isNarrow(),
        running: running && step === 5 && !spot,
        sheet: !sheet ? 'closed' : sort === 'cyclePos' ? 'show' : 'pick',
        noneGood: step === 7 && !spot && !!$('[data-results-list]') && !$('[data-pill="constructive"]'),
        chart,
        mode: (dd?.dataset.drawdownCard as PageState['mode']) ?? null,
        current: num(dd?.dataset.current),
        typical: num(dd?.dataset.typical),
        low: num(dd?.dataset.low),
        rise: num(dd?.dataset.rise),
        first: dd?.dataset.first ?? null,
        last: dd?.dataset.last ?? null,
      };
    };

    /** Put the stock page where this step needs it: the Cycle tab, all history, the mode. */
    const setStage = (seen: PageState) => {
      if (spot || step < 10 || step > 15) return;
      if ($('#tab-cycle[aria-selected="false"]')) return tap('#tab-cycle');
      if (step >= 11 && $('[data-range="max"][aria-pressed="false"]')) return tap('[data-range="max"]');
      if (!seen.mode) return;
      const want = step === 14 ? wish.current : 'drawdown';
      if (want && seen.mode !== want) tap(`[data-drawdown-card] [data-mode="${want}"]`);
      else if (step === 14) wish.current = null;
    };

    const tick = () => {
      frame = requestAnimationFrame(tick);
      const rootEl = root.current;
      const ringEl = ring.current;
      const pressEl = press.current;
      const cardEl = card.current;
      if (!rootEl || !ringEl || !pressEl || !cardEl) return;
      const now = performance.now();

      const seen = readPage(now);
      setStage(seen);
      const aim: Target | null = spot
        ? { lit: '[data-tour-row]' }
        : trouble === 'example' || trouble === 'nochart'
          ? null
          : targetOf(step, seen);
      target.current = aim;
      const tabOpen = spot || step < 10 || step > 15 || !!$('#tab-cycle[aria-selected="true"]');
      const lit = aim && tabOpen ? visible(aim.lit) : null;
      seen.ready = !!lit;
      if (lit) seenAt = now;

      const text = JSON.stringify(seen);
      if (text !== state) {
        state = text;
        setPage(seen);
      }
      const lost = !lit && now - seenAt > SLOW_MS;
      // It arrived after all: carry on as if it had never been slow.
      if ((trouble === 'slow' && lit) || (trouble === 'nochart' && seen.chart === 'ok')) onTrouble(null);
      if (spot) {
        if (lost) onLost();
      } else if (!trouble) {
        if (seen.chart === 'none') onTrouble('nochart');
        else if (lost) onTrouble('slow');
      }

      // ── The room there is ──
      const vw = html.clientWidth;
      const vh = window.innerHeight;
      const phone = vw < SHELL_DESKTOP_MIN_PX;
      const inSheet = !!lit?.closest('[role="dialog"]');
      const header = visible('header');
      const bar = visible('[data-tab-bar]');
      // The stock page's tabs stick under the header once the page has scrolled.
      const tabs = step >= 10 && !spot ? visible('.stock-tabs') : null;
      const under = header ? Math.max(0, boxOf(header).t + boxOf(header).h) : 58;
      const top = inSheet ? 0 : under + (tabs ? boxOf(tabs).h : 0);
      const bottom = inSheet || !bar ? 0 : Math.max(0, vh - boxOf(bar).t);
      const dockEl = visible('[data-run-dock]');
      const dockPinned = !!dockEl && getComputedStyle(dockEl).position === 'fixed';
      const pinned = inSheet || (dockPinned && !!lit && dockEl!.contains(lit));
      const cardW = phone ? vw - 20 : aim?.wide ? Math.min(440, vw - 24) : 340;
      cardEl.style.width = `${phone || !place ? cardW : Math.min(cardW, place.w)}px`;
      const cardH = cardEl.offsetHeight;
      const ready = key.current;

      if (!lit) {
        // Nothing to light yet, or any more: the card waits at the foot, or in the middle.
        rootEl.dataset.lit = 'off';
        pressEl.style.opacity = '0';
        cardEl.style.left = `${Math.round((vw - cardEl.offsetWidth) / 2)}px`;
        cardEl.style.top = `${Math.round(Math.max(top + 6, phone ? vh - bottom - 10 - cardH : (vh - cardH) / 2))}px`;
        layout = { step: '', all: '' };
        place = null;
        glide = { from: null, at: 0, to: '' };
        if (shown !== ready && (trouble || now - started > 900)) {
          shown = ready;
          setPlaced(ready);
        }
        return;
      }

      // ── Where the card goes, and how far to scroll first ──
      const pending = scroll ? scroll.to - window.scrollY : 0;
      const settled = (b: Box): Box => ({ ...b, t: b.t - pending });
      const litBox = boxOf(lit);
      const must = boxOf((aim?.must ? visible(aim.must) : null) ?? lit);
      must.h = Math.min(must.h, 260); // a tall list needs only its beginning in sight
      const forStep = `${ready}|${vw}|${Math.round(vh / 120)}|${seen.sheet}|${seen.mode}`;
      const all = `${forStep}|${cardH}|${Math.round((litBox.t + window.scrollY) / 4)}|${Math.round(Math.min(litBox.h, 1200) / 4)}`;
      const fresh = forStep !== layout.step || nudged !== nudge.current;
      if (fresh) {
        userMoved = false;
        tries = 0;
        bringColumn(lit, aim);
      }
      place = placeCard({
        vw,
        vh,
        top,
        bottom,
        dock: dockPinned && !pinned ? boxOf(dockEl!).h : 0,
        lit: settled(litBox),
        must: settled(must),
        pinned,
        phone,
        cardW,
        cardH,
        wide: !!aim?.wide,
      });
      // Something moved, or the last scroll ended short of the place (a resize that arrives in
      // two halves, a page still growing): scroll again, a few times at most, and never once
      // the reader has scrolled for themselves.
      const changed = fresh || all !== layout.all;
      const short = !scroll && tries < 4 && Math.abs(place.scroll) > 8;
      if ((changed || short) && !userMoved && Math.abs(place.scroll) > 2) {
        const max = html.scrollHeight - vh;
        const to = Math.max(0, Math.min(max, window.scrollY + pending + place.scroll));
        scroll = { from: window.scrollY, to, at: now };
        tries += 1;
      }
      nudged = nudge.current;
      layout = { step: forStep, all };
      if (scroll) {
        const t = still ? 1 : Math.min(1, (now - scroll.at) / SCROLL_MS);
        window.scrollTo({ top: scroll.from + (scroll.to - scroll.from) * ease(t), behavior: 'instant' });
        if (t >= 1) scroll = null;
      }

      // ── The ring glides from the last control to this one, then follows the page ──
      const pad = inSheet || aim?.wide ? 4 : 6;
      const lo = pinned ? 4 : top + 4;
      const hi = pinned ? vh - 4 : vh - bottom - 4;
      const clip = (b: Box, by: number): Box => {
        const l = Math.max(4, b.l - by);
        const t = Math.max(lo, Math.min(hi, b.t - by));
        return {
          l,
          t,
          w: Math.max(0, Math.min(vw - 4, b.l + b.w + by) - l),
          h: Math.max(0, Math.min(hi, b.t + b.h + by) - t),
        };
      };
      const goal = clip(boxOf(lit), pad);
      if (glide.to !== aim!.lit) glide = { from: ringBox.current, at: now, to: aim!.lit };
      const g = still || !glide.from ? 1 : Math.min(1, (now - glide.at) / GLIDE_MS);
      const mix = (a: number, b: number) => a + (b - a) * ease(g);
      const from = glide.from;
      ringBox.current =
        from && g < 1
          ? { l: mix(from.l, goal.l), t: mix(from.t, goal.t), w: mix(from.w, goal.w), h: mix(from.h, goal.h) }
          : goal;
      paint(ringEl, ringBox.current);
      const round = parseFloat(getComputedStyle(lit).borderTopLeftRadius) || 6;
      ringEl.style.borderRadius = `${round + pad}px`;
      const inner = aim?.press ? visible(aim.press) : null;
      if (inner && g >= 1) {
        paint(pressEl, clip(boxOf(inner), 2));
        pressEl.style.opacity = '1';
      } else pressEl.style.opacity = '0';

      if (place) {
        const b = settled(boxOf(lit));
        const y =
          place.mode === 'right'
            ? b.t
            : place.mode === 'below'
              ? b.t + b.h + 14
              : place.mode === 'above'
                ? b.t - 14 - cardH
                : place.y;
        const most = vh - bottom - 8 - cardH;
        cardEl.style.left = `${Math.round(place.x)}px`;
        cardEl.style.top = `${Math.round(Math.min(most, Math.max(top + 6, y)))}px`;
      }
      rootEl.dataset.lit = 'on';
      if (shown !== ready) {
        shown = ready;
        setPlaced(ready);
      }
    };

    const moved = () => {
      userMoved = true;
      scroll = null;
    };
    // The same, by the keys that scroll and by the page's own scrollbar.
    const movedBy = (e: Event) => {
      const keys = e instanceof KeyboardEvent && SCROLL_KEYS.includes(e.key);
      if (e.isTrusted && (keys || e.target === html)) moved();
    };
    window.addEventListener('wheel', moved, { passive: true });
    window.addEventListener('touchmove', moved, { passive: true });
    window.addEventListener('keydown', movedBy, true);
    window.addEventListener('mousedown', movedBy, true);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('wheel', moved);
      window.removeEventListener('touchmove', moved);
      window.removeEventListener('keydown', movedBy, true);
      window.removeEventListener('mousedown', movedBy, true);
    };
  }, [off, spot, step, running, trouble, onTrouble, onLost, root, ring, press, card, target, nudge]);

  return { page, placed };
}

/** What a press on something INSIDE the lit control should press instead: the control. */
function rowOf(el: Element, allow?: string): HTMLElement | null {
  if (!allow) return null;
  if (!allow.includes('[data-row]')) return el.closest<HTMLElement>(allow);
  return (
    el.closest<HTMLElement>('[data-row]') ??
    el.closest('.result-card')?.querySelector<HTMLElement>('.result-card-open') ??
    null
  );
}

/**
 * Only the lit control answers. Every other press is stopped before the page sees it, and
 * brings the lit control back into view; Tab walks between the lit control and the card.
 * Scrolling always works, and a press made by code (the page's own, or the stage's) passes.
 */
export function useOnlyTheLitControl({
  root,
  ring,
  target,
  nudge,
  panel,
  onPress,
}: {
  root: RefObject<HTMLDivElement | null>;
  ring: RefObject<HTMLDivElement | null>;
  target: RefObject<Target | null>;
  nudge: RefObject<number>;
  panel: boolean;
  onPress: (el: Element) => void;
}) {
  const press = useRef(onPress);
  useLayoutEffect(() => {
    press.current = onPress;
  });

  useEffect(() => {
    const ours = (el: Element) => !!root.current?.contains(el);
    const supportOpen = () => !!$('[data-support-dialog]');
    const allowed = (el: Element) => {
      const sel = panel ? null : target.current?.allow;
      const hit = sel ? el.closest(sel) : null;
      if (!hit) return false;
      // A row opens the stock; the small buttons inside it (the rating filter, ⓘ) do not.
      const button = el.closest('button, [role="button"]');
      return !button || button === hit || !hit.contains(button);
    };
    // The page answers the press first, the tour after it: the other way round, "keep
    // Constructive" is already on when its own button toggles it, and goes off again.
    const after = (el: Element) => void window.setTimeout(() => press.current(el), 0);
    const guard = (e: MouseEvent) => {
      if (!e.isTrusted || supportOpen()) return;
      const el = e.target instanceof Element ? e.target : document.documentElement;
      if (ours(el)) return;
      const plain = !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) && e.type !== 'auxclick';
      // "Any stock can be tapped": a small button inside a row (its rating, an ⓘ) opens the
      // row too, and the ⓘ in the column heading sorts the column.
      const row = plain && e.type === 'click' && !panel ? rowOf(el, target.current?.allow) : null;
      if (plain && allowed(el)) {
        if (e.type === 'click') after(el);
        return;
      }
      // Dragging the page's own scrollbar is scrolling, not a press.
      if (el === document.documentElement && e.type !== 'click') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (row) {
        row.click();
        after(row);
        return;
      }
      if (e.type === 'click' && !panel) {
        nudge.current += 1;
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          ring.current?.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.015)' }, { transform: 'scale(1)' }],
            320,
          );
        }
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (!e.isTrusted || supportOpen()) return;
      const active = document.activeElement;
      if (e.key === 'Tab') {
        const sel = panel ? null : target.current?.allow;
        const theirs = sel
          ? [...document.querySelectorAll<HTMLElement>(sel)]
              .map((el) =>
                el.matches('a, button, select, [tabindex="0"]') ? el : el.querySelector<HTMLElement>('a[href]'),
              )
              .filter((el) => !!el && el.getClientRects().length > 0 && !el.matches(':disabled'))
          : [];
        const mine = [
          ...(root.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]') ?? []),
        ].filter((el) => el.getClientRects().length > 0);
        const all = [...theirs, ...mine];
        e.preventDefault();
        e.stopImmediatePropagation();
        if (all.length === 0) return;
        const i = all.indexOf(active as HTMLElement);
        const step = e.shiftKey ? -1 : 1;
        const at = i < 0 ? (e.shiftKey ? all.length - 1 : 0) : (i + step + all.length) % all.length;
        all[at]!.focus();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;
      if (active && ours(active)) return;
      if (active && allowed(active)) {
        // The table's headings sort on Enter with no click to hear.
        if ((e.key === 'Enter' || e.key === ' ') && active.matches('th')) after(active);
        return;
      }
      if (e.key === 'Escape' && $('[data-filter-sheet]')) return;
      if (!panel && SCROLL_KEYS.includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    // Scrolling under a full window would move a page nobody can see.
    const hold = (e: Event) => {
      if (panel && !supportOpen() && !(e.target instanceof Element && e.target.closest('.tour-panel'))) {
        e.preventDefault();
      }
    };
    const kinds = ['pointerdown', 'mousedown', 'click', 'dblclick', 'auxclick'] as const;
    for (const k of kinds) window.addEventListener(k, guard, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('wheel', hold, { passive: false });
    window.addEventListener('touchmove', hold, { passive: false });
    return () => {
      for (const k of kinds) window.removeEventListener(k, guard, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('wheel', hold);
      window.removeEventListener('touchmove', hold);
    };
  }, [root, ring, target, nudge, panel]);

  // The phone's Sort & filter pop-up closes when it is pressed or focused outside. The card
  // is outside it, so those two events stop at the card.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const stop = (e: Event) => e.stopPropagation();
    el.addEventListener('pointerdown', stop);
    el.addEventListener('focusin', stop);
    return () => {
      el.removeEventListener('pointerdown', stop);
      el.removeEventListener('focusin', stop);
    };
  }, [root]);
}
