import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

import { SHELL_DESKTOP_MIN_PX } from '@/lib/shell';
import { cardGap, placeCard, type Box, type Placement } from '@/lib/tour/place';

import { chartVerdict, EMPTY_PAGE, isNarrow, targetOf, type PageState, type Target } from './steps';

/**
 * The tour's eyes and hands: on every frame it reads the page, keeps the ring on the lit
 * control, scrolls it into view and places the card beside it. One loop, written straight
 * to the elements' styles, so nothing flickers through a React render.
 */
export type Trouble = 'run' | 'example' | 'slow' | 'nochart' | null;

/** How long a page may take before the card says so, and a stock may be without a chart. */
const SLOW_MS = 12_000;
/** A stock page is the heaviest page we have: on a budget phone it can take half a minute. */
const SLOW_STOCK_MS = 45_000;
/** After the tour has answered a press, how long more presses of the same control are ignored. */
const ANSWER_MS = 1500;
/** How much lost time, in slow frames, a move of the light may wait for (see `forgive`). */
const FORGIVE_MS = 450;
/** A press off the lit control draws the eye back to it, but not on every one of a burst of taps. */
const NUDGE_EVERY_MS = 600;
const SCROLL_MS = 480;
const GLIDE_MS = 520;
/**
 * How long the light and the card take to travel: long enough to follow with the eye, a
 * little longer the further they go, never long enough to feel like waiting.
 */
const travelMs = (px: number) => Math.round(Math.min(720, Math.max(380, 340 + px * 0.55)));
const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'];

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel);
const num = (v: string | undefined) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { l: r.left, t: r.top, w: r.width, h: r.height };
};
/**
 * Is this pinned to the screen right now, by itself or by what it sits in (a pop-up, a bar)?
 * A sticky bar scrolls with the page until it reaches its place and is pinned from then on,
 * so it is asked every frame which of the two it is doing.
 */
const pinnedBy = new WeakMap<HTMLElement, { el: HTMLElement; sticky: boolean; top: number } | null>();
function onScreenLayer(el: HTMLElement): boolean {
  let hit = pinnedBy.get(el);
  if (hit === undefined) {
    hit = null;
    for (let c: HTMLElement | null = el; c && c !== document.body; c = c.parentElement) {
      const cs = getComputedStyle(c);
      if (cs.position === 'fixed' || cs.position === 'sticky') {
        hit = { el: c, sticky: cs.position === 'sticky', top: parseFloat(cs.top) || 0 };
        break;
      }
    }
    pinnedBy.set(el, hit);
  }
  if (!hit) return false;
  return !hit.sticky || hit.el.getBoundingClientRect().top <= hit.top + 0.5;
}
/** The bars tour.css lifts above the light (dimmed): the one holding the lit control stays. */
const BARS = "header[role='banner'], [data-tab-bar], .stock-tabs, .results-toolbar";
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** A wide table scrolls sideways in its own box: show the column to press, or its beginning. */
function bringColumn(lit: HTMLElement, aim: Target | null) {
  const strip = lit.querySelector<HTMLElement>('.results-table-wrap');
  if (!strip || strip.clientWidth === 0) return;
  const column = aim?.press ? strip.querySelector(aim.press) : null;
  const over = column ? column.getBoundingClientRect().right - strip.getBoundingClientRect().right : 0;
  strip.scrollLeft = column ? strip.scrollLeft + Math.max(0, over) : 0;
}
/**
 * Every style the loop writes goes through here, and only a CHANGED value reaches the page.
 * ⚠️ Writing the same value every frame still invalidates the page's layout, so the next
 * frame's reads had to lay out the whole page again: on the 500-row results list that was
 * 46 ms a frame on a mid-range phone, and the tour stuttered on the pages it exists to show.
 */
const written = new WeakMap<HTMLElement, Map<string, string>>();
function put(el: HTMLElement, prop: string, value: string) {
  let seen = written.get(el);
  if (!seen) written.set(el, (seen = new Map()));
  if (seen.get(prop) === value) return;
  seen.set(prop, value);
  if (prop.startsWith('data-')) el.setAttribute(prop, value);
  else el.style.setProperty(prop, value);
}
const px = (v: number) => `${Math.round(v * 2) / 2}px`;
/**
 * Moved with `translate`, sized with width and height: following a scrolling page then only
 * moves a layer, and nothing (least of all the ring's screen-wide shadow) is painted again.
 */
function paint(el: HTMLElement, b: Box, page = false) {
  // On the PAGE layer the box is written in page coordinates, so the browser carries it
  // with the page as it scrolls, in the same frame as what it marks (no code runs).
  put(el, 'data-anchor', page ? 'page' : 'screen');
  put(el, 'translate', `${px(b.l)} ${px(b.t + (page ? window.scrollY : 0))}`);
  put(el, 'width', px(b.w));
  put(el, 'height', px(b.h));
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
  // Where the card was last drawn. Kept across the restarts below, like the ring's box: the
  // page's state changing mid-step restarts this effect, and a fresh start would snap it.
  const cardY = useRef<{ x: number; y: number } | null>(null);
  // Was the light on last frame? When it comes back on (after a welcome page, or on a new
  // page), it starts from the card the reader was just reading and travels to the control,
  // so the eye is led there instead of the light popping up somewhere new.
  const ringShown = useRef(false);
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
    if (off) {
      ringShown.current = false;
      return;
    }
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
    let scroll: { from: number; to: number; at: number; ms: number } | null = null;
    // `sy`: the page's scroll when the glide began. A glide on the page layer starts from a
    // place ON THE PAGE, so a reader scrolling mid-glide carries its start along too.
    /*
     * `screen`: a glide to a NEW control on a phone, drawn on the screen rather than on the
     * page. It runs from where the light is to where the control WILL be once the page has
     * scrolled, in step with that scroll, so the eye follows one straight move. Drawn on the
     * page instead, the light crossed every row between the two controls as the page slid
     * under it, and at step 6 to 7 it dipped below the search box before climbing back to
     * the rating chips (owner, 2026-12-20).
     */
    let glide: { from: Box | null; at: number; to: string; ms: number; sy?: number; screen?: boolean } = { from: null, at: 0, to: '', ms: GLIDE_MS };
    /*
     * Where the ring and the card were aimed last frame, and the page's scroll then. When the
     * thing they mark grows, shrinks or moves on its own (a list filling in, a card's words
     * changing), they glide to the new place instead of snapping there. Movement that is only
     * the page scrolling is followed exactly, or they would trail behind what they mark.
     */
    let lastGoal: Box | null = null;
    type Pt = { x: number; y: number };
    let lastY: Pt | null = cardY.current;
    let lastShownY: Pt | null = cardY.current;
    let lastSy = 0;
    let cardGlide: { from: Pt; at: number; ms: number } | null = null;
    const REFLOW_PX = 16;
    /** The light set out from a full window: it opens as the whole screen and closes in. */
    let fromWindow = false;
    /** Where the card is drawn this frame: `want`, reached by a glide when it jumped. */
    const glideCard = (want: Pt, scrolled = 0): Pt => {
      const now = performance.now();
      const jump = lastY
        ? Math.abs(want.x - lastY.x) + Math.min(Math.abs(want.y - lastY.y), Math.abs(want.y - (lastY.y - scrolled)))
        : 0;
      if (lastY && !still && jump > REFLOW_PX) {
        const from = lastShownY ?? lastY;
        cardGlide = { from, at: now, ms: travelMs(Math.hypot(want.x - from.x, want.y - from.y)) };
      }
      let shown = want;
      if (cardGlide) {
        const t = Math.min(1, (now - cardGlide.at) / cardGlide.ms);
        const e = ease(t);
        shown = { x: cardGlide.from.x + (want.x - cardGlide.from.x) * e, y: cardGlide.from.y + (want.y - cardGlide.from.y) * e };
        if (t >= 1) cardGlide = null;
      }
      lastY = want;
      lastShownY = cardY.current = shown;
      return shown;
    };
    let pressedAt = 0;
    let noChartSince = 0;
    let seenAt = started;
    let nudged = nudge.current;

    /*
     * ⚠️ The page is read every frame, so every lookup is remembered for a few frames. A
     * selector with an attribute in it walks the whole page, and the results list is 16,000
     * elements: fifteen such walks a frame were 25 ms on a mid-range phone, before anything
     * was drawn. A remembered element is used only while it is still in the page and still
     * matches, and the page is asked again at least every 100 ms.
     */
    let frameNo = 0;
    const memo = new Map<string, { els: HTMLElement[]; at: number }>();
    const all = (sel: string): HTMLElement[] => {
      const hit = memo.get(sel);
      if (hit && frameNo - hit.at < 6 && hit.els.every((e) => e.isConnected && e.matches(sel))) return hit.els;
      const els = [...document.querySelectorAll<HTMLElement>(sel)];
      memo.set(sel, { els, at: frameNo });
      return els;
    };
    const $ = (sel: string): HTMLElement | null => all(sel)[0] ?? null;
    const bars = () => all(BARS);
    /** The first match the reader can actually see: a table and its cards are both in the page. */
    const visible = (sel: string): HTMLElement | null => {
      for (const el of all(sel)) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
      }
      return null;
    };

    /**
     * The same, asked of the page again when the FIRST match has changed. ⚠️ Sorting moves the
     * rows without replacing them, so the remembered first stock was still in the page and still
     * matched, 160px further down: step 9 scrolled a phone held sideways to it and then back
     * (2026-12-23). `querySelector` stops at the first match, so this costs next to nothing.
     */
    const firstVisible = (sel: string): HTMLElement | null => {
      if (document.querySelector(sel) !== (memo.get(sel)?.els[0] ?? null)) memo.delete(sel);
      return visible(sel);
    };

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
        const loading = !!$('[data-drawdown-wait="loading"]');
        const tab = !!$('#tab-cycle');
        if (loading || !tab) noChartSince = 0;
        else noChartSince ||= now;
        chart = chartVerdict({
          card: !!dd,
          failed: !!$('[data-drawdown-wait="failed"]'),
          loading,
          tab,
          missing: !!$('[data-stock-missing]'),
          tabWithoutChartMs: noChartSince ? now - noChartSince : 0,
        });
      }
      return {
        ready: false,
        narrow: isNarrow(),
        running: running && step === 5 && !spot,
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

    let lastTick = 0;
    let forgive = FORGIVE_MS;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      frameNo += 1;
      /*
       * ⚡ A frame that took far longer than a frame (a phone busy drawing a page that has just
       * arrived) is time the reader never saw move. Every glide and scroll is moved forward by
       * it, so they carry on from where the reader last saw them instead of leaping to where
       * they would have been (owner, 2026-12-20: "in the phone, it is still jumpy"). Measured
       * on the stock page's arrival: one 400 ms frame turned the scroll to the chart into a
       * single 330px jump.
       */
      const tickAt = performance.now();
      const took = lastTick ? tickAt - lastTick : 0;
      lastTick = tickAt;
      // ⚠️ One hiccup is forgiven, a slow PHONE is not (2026-12-26). When every frame is slow,
      // giving each one its time back made the half-second scroll of step 6 to 7 last 3 s at a
      // sixth of this laptop's speed and over 10 s at a twelfth, with the button the card asks
      // for still sliding away from the reader's taps. So the allowance runs out, and refills
      // slowly: past it, a slow phone takes bigger steps and arrives on time.
      forgive = Math.min(FORGIVE_MS, forgive + took * 0.1);
      const stalled = Math.min(took - 1000 / 60, forgive);
      if (stalled > 20) {
        forgive -= stalled;
        if (scroll) scroll.at += stalled;
        if (glide.from) glide.at += stalled;
        if (cardGlide) cardGlide.at += stalled;
      }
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
      let lit = aim && tabOpen ? visible(aim.lit) : null;
      // A control in a pop-up that is still sliding open (none is today; the phone's Sort &
      // filter sheet was, until step 8 became one tap) is not lit until the pop-up has stopped:
      // chasing a moving target sent the light wandering across the top of the screen. Then
      // it travels from the card to it.
      const opening = lit?.closest<HTMLElement>('[role="dialog"]');
      // Only an animation that ENDS counts: a spinner inside would otherwise hold it forever.
      const sliding = (a: Animation) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity;
      if (opening && opening.getAnimations({ subtree: true }).some(sliding)) lit = null;
      seen.ready = !!lit;
      // The pointer to the Account row waits for the Account PAGE before it counts as lost:
      // on a slow machine the move from the Screener alone can take longer than SLOW_MS.
      if (lit || (spot && window.location.pathname !== '/account')) seenAt = now;

      const text = JSON.stringify(seen);
      if (text !== state) {
        state = text;
        setPage(seen);
      }
      const stockStep = !spot && step >= 10 && step <= 15;
      const lost = !lit && now - seenAt > (stockStep ? SLOW_STOCK_MS : SLOW_MS);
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
      put(cardEl, 'width', `${phone || !place ? cardW : Math.min(cardW, place.w)}px`);
      const cardH = cardEl.offsetHeight;
      const ready = key.current;
      // ⚠️ Never past the right edge on the way: a wider step's card takes its width at once,
      // so it hung off the screen for the first quarter second of its glide, at step 9 on a
      // tablet and, with the next page still loading, at step 6 on a laptop (2026-12-23).
      const onScreenX = (x: number, goal: number) => Math.min(x, Math.max(goal, vw - 8 - cardEl.offsetWidth));

      if (!lit) {
        // Nothing to light yet, or any more: the card waits at the foot, or in the middle.
        put(rootEl, 'data-lit', 'off');
        put(pressEl, 'opacity', '0');
        const foot = glideCard({
          x: (vw - cardEl.offsetWidth) / 2,
          y: Math.max(top + 6, phone ? vh - bottom - 10 - cardH : (vh - cardH) / 2),
        });
        const x = onScreenX(foot.x, (vw - cardEl.offsetWidth) / 2);
        put(cardEl, 'translate', `${Math.round(x)}px ${Math.round(foot.y)}px`);
        ringShown.current = false;
        layout = { step: '', all: '' };
        place = null;
        glide = { from: null, at: 0, to: '', ms: GLIDE_MS };
        lastGoal = null;
        lastSy = window.scrollY;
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
      const must = boxOf((aim?.must ? firstVisible(aim.must) : null) ?? lit);
      must.h = Math.min(must.h, aim?.peek ?? 260); // a tall list needs only its beginning in sight
      const forStep = `${ready}|${vw}|${Math.round(vh / 120)}|${seen.mode}`;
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
        scroll = { from: window.scrollY, to, at: now, ms: SCROLL_MS };
        tries += 1;
      }
      nudged = nudge.current;
      layout = { step: forStep, all };
      if (scroll) {
        const t = still ? 1 : Math.min(1, (now - scroll.at) / scroll.ms);
        window.scrollTo({ top: scroll.from + (scroll.to - scroll.from) * ease(t), behavior: 'instant' });
        if (t >= 1) scroll = null;
      }

      // ── The ring glides from the last control to this one, then follows the page ──
      const pad = inSheet || aim?.wide ? 4 : 6;
      /*
       * ⚠️ The ring is NOT cut off at the header or the tab bar (owner, 2026-12-19). It was,
       * and a reader scrolling during a step saw the light squash against the header and stay
       * there while the thing it marks slid away under it. Now it stays on the thing,
       * wherever the reader scrolls. Only a very tall list is cut, a screen beyond each edge,
       * so the layer is not thousands of pixels tall.
       */
      // ⚠️ While a pop-up is open (as the phone filter sheet at step 8 was) NO bar is lifted. The
      // lifted bars sit at 310, above every pop-up (200), so the tab bar covered the sheet's
      // "Show results" and the reader could neither press nor scroll to it (owner,
      // 2026-12-19). A pop-up's own backdrop dims what is behind it anyway.
      const modal = inSheet || !!document.querySelector('[role="dialog"][data-state="open"]');
      const raw = boxOf(lit);
      const goal: Box = {
        l: Math.max(4, raw.l - pad),
        t: raw.t - pad,
        w: Math.max(0, Math.min(vw - 4, raw.l + raw.w + pad) - Math.max(4, raw.l - pad)),
        h: raw.h + 2 * pad,
      };
      const onPage = !pinned && !onScreenLayer(lit);
      // ⚠️ And never past the page's own top or end: a box on the page layer that reaches
      // beyond the end makes the page longer, so the reader could scroll on forever.
      const sy0 = window.scrollY;
      // ⚠️ Not <body>'s own box: it is one screen tall and the page flows out of it.
      let pageEnd = vh;
      for (const c of document.body.children) {
        if (c === rootEl || !(c instanceof HTMLElement) || c.offsetParent === null) continue;
        const pos = getComputedStyle(c).position;
        if (pos === 'static' || pos === 'relative') pageEnd = Math.max(pageEnd, c.getBoundingClientRect().bottom);
      }
      const cut = (b: Box): Box => {
        const t = Math.max(b.t, -vh, -sy0);
        return { ...b, t, h: Math.max(0, Math.min(b.t + b.h, 2 * vh, pageEnd) - t) };
      };
      const sy = window.scrollY;
      const scrolled = sy - lastSy;
      if (glide.to !== aim!.lit) {
        let from = ringBox.current;
        fromWindow = false;
        if (!ringShown.current) {
          // Coming back on: start from the card, the last thing the reader looked at.
          const c = cardEl.getBoundingClientRect();
          const seenCard = c.width > 0 && Number(getComputedStyle(cardEl).opacity) > 0.05;
          fromWindow = !seenCard;
          from = seenCard ? { l: c.left, t: c.top, w: c.width, h: c.height } : { l: 0, t: 0, w: vw, h: vh };
        }
        const dist = from
          ? Math.hypot(from.l + from.w / 2 - (goal.l + goal.w / 2), from.t + from.h / 2 - (goal.t + goal.h / 2)) +
            (Math.abs(from.w - goal.w) + Math.abs(from.h - goal.h)) / 4
          : 0;
        glide = { from, at: now, to: aim!.lit, ms: travelMs(dist), sy, screen: phone && !!from };
        if (glide.screen && scroll) {
          // One move, not two: the scroll and the light start and land together.
          if (scroll.at === now) scroll.ms = glide.ms;
          else glide.ms = Math.max(glide.ms, scroll.at + scroll.ms - now);
        }
      } else if (lastGoal && !still && ringBox.current) {
        // The smaller of the two readings, so a fixed control (which does not move with the
        // page) and an ordinary one (which does) are both judged fairly.
        const edge = (a: Box, b: Box, dy: number) =>
          Math.abs(a.l - b.l) + Math.abs(a.t - (b.t - dy)) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h);
        // While the page is scrolling, movement is the scroll (a sticky bar moves partly with
        // it and then stops, which neither reading matches): only a change of SIZE glides then.
        // ⚠️ Never restarted while one is under way: the glide aims at where the thing IS each
        // frame, so a list still filling in (its height changing every frame) restarted it every
        // frame and the light stood still while the page moved. Nor for something taller than
        // the screen, whose edges are off it.
        const gliding = !!glide.from && now - glide.at < glide.ms;
        const resized =
          !gliding && goal.h < vh && Math.abs(goal.w - lastGoal.w) + Math.abs(goal.h - lastGoal.h) > REFLOW_PX;
        const moved = !gliding && scrolled === 0 && Math.min(edge(goal, lastGoal, 0), edge(goal, lastGoal, scrolled)) > REFLOW_PX;
        if (resized || moved) {
          glide = { from: ringBox.current, at: now, to: aim!.lit, ms: 360, sy };
        }
      }
      lastGoal = goal;
      ringShown.current = true;
      const g = still || !glide.from ? 1 : Math.min(1, (now - glide.at) / glide.ms);
      const mix = (a: number, b: number) => a + (b - a) * ease(g);
      const onScreen = !!glide.screen && g < 1;
      const from =
        glide.from && onPage && !onScreen && glide.sy !== undefined ? { ...glide.from, t: glide.from.t - (sy - glide.sy) } : glide.from;
      // On a screen glide the light aims at where the control will be when the scroll ends.
      const left = onScreen && scroll ? scroll.to - window.scrollY : 0;
      const dest = left ? { ...goal, t: goal.t - left } : goal;
      // Where the light was last frame; on a new page, the card it sets out from.
      // Out of a full window it was nowhere yet: opening as the whole screen is not resting
      // under the header, so the header stays down until the light has closed in past it.
      const before = glide.at !== now ? ringBox.current : fromWindow ? null : glide.from;
      ringBox.current =
        from && g < 1
          ? { l: mix(from.l, dest.l), t: mix(from.t, dest.t), w: mix(from.w, dest.w), h: mix(from.h, dest.h) }
          : goal;
      paint(ringEl, onScreen ? ringBox.current : cut(ringBox.current), onPage && !onScreen);
      if (!onScreen && glide.screen) glide.screen = false;
      /*
       * ⚠️ ONE RULE for the bars (owner, 2026-12-23: "every time I am finding a new one").
       * A bar covers the light only where the light RESTS under it; a light passing a bar
       * on its way goes over it. Each earlier fix named one bar and one move (6 to 7, 7 to 8)
       * and the next move broke the same way: 9 to 10 went behind the stock page's tabs at
       * every size, and a phone held sideways lost the light behind the header at four more.
       * e2e/tour-light.spec.ts reads every frame of every move, both ways, at eleven sizes.
       *
       * Decided AFTER the ring's box for this frame, so the bar never trails it by a frame.
       */
      const overlap = (bar: DOMRect, b: Box | null) =>
        b && b.l < bar.right && b.l + b.w > bar.left ? Math.min(b.t + b.h, bar.bottom) - Math.max(b.t, bar.top) : 0;
      // Where the light will be once the page has finished scrolling.
      const rest: Box = { ...goal, t: goal.t - (scroll ? scroll.to - window.scrollY : 0) };
      for (const bar of bars()) {
        const r = bar.getBoundingClientRect();
        const held = bar.hasAttribute('data-tour-holds');
        // A bar resting in the page (the toolbar, the stock tabs before they stick) is
        // ordinary content: nothing slides under it, so it is never lifted.
        const inPage = bar.matches('.results-toolbar, .stock-tabs');
        const atRest = inPage && (getComputedStyle(bar).position !== 'sticky' || r.top > under + 1);
        // Such a bar is pinned only while the page is past it, so a control ABOVE it on the
        // page cannot end up under it, wherever the two are while the page still scrolls.
        const above = inPage && !!(bar.compareDocumentPosition(lit) & Node.DOCUMENT_POSITION_PRECEDING);
        const passing =
          // The light travelling, or the tour's own scroll still carrying it.
          (g < 1 || !!scroll) &&
          overlap(r, ringBox.current) > 0 &&
          // Resting under it, more than by the ring's own margin: there it slides under.
          (above || overlap(r, rest) <= pad + 2) &&
          // Already under it (the tab bar under a tall list): it would flash bright and dim again.
          (held || overlap(r, before) <= pad + 2);
        // A bar INSIDE the lit area (the Results toolbar inside the ranked list at step 6)
        // is part of what is lit; dimming it left a dull strip inside a bright frame.
        if (modal || bar.contains(lit) || lit.contains(bar) || atRest || passing) put(bar, 'data-tour-holds', '');
        else if (held) {
          bar.removeAttribute('data-tour-holds');
          written.get(bar)?.delete('data-tour-holds');
        }
      }
      const round = parseFloat(getComputedStyle(lit).borderTopLeftRadius) || 6;
      put(ringEl, 'border-radius', `${round + pad}px`);
      const inner = aim?.press ? visible(aim.press) : null;
      if (inner && g >= 1) {
        const ib = boxOf(inner);
        paint(pressEl, cut({ l: ib.l - 2, t: ib.t - 2, w: ib.w + 4, h: ib.h + 4 }), onPage && !onScreenLayer(inner));
        put(pressEl, 'opacity', '1');
      } else put(pressEl, 'opacity', '0');

      if (place) {
        const b = settled(boxOf(lit));
        const y =
          place.mode === 'right'
            ? b.t
            : place.mode === 'below'
              ? b.t + b.h + cardGap(vh)
              : place.mode === 'above'
                ? b.t - cardGap(vh) - cardH
                : place.y;
        const most = vh - bottom - 8 - cardH;
        const want = Math.min(most, Math.max(top + 6, y));
        const at = glideCard({ x: place.x, y: want }, scrolled);
        const x = onScreenX(at.x, place.x);
        put(cardEl, 'translate', `${Math.round(x)}px ${Math.round(at.y)}px`);
      } else {
        lastY = lastShownY = cardY.current = null;
      }
      lastSy = sy;
      put(rootEl, 'data-lit', 'on');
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
    const supportOpen = () => !!$('[data-support-dialog], [data-over-tour]');
    const allowed = (el: Element) => {
      const sel = panel ? null : target.current?.allow;
      const hit = sel ? el.closest(sel) : null;
      if (!hit) return false;
      // A row opens the stock; the small buttons inside it (the rating filter, ⓘ) do not.
      const button = el.closest('button, [role="button"]');
      return !button || button === hit || !hit.contains(button);
    };
    /*
     * ⚠️ ONE PRESS PER STEP, HOWEVER OFTEN IT IS TAPPED (2026-12-26). A reader from the ads
     * tapped "Constructive or better" 44 times inside a minute. On a slow phone the answer
     * takes a moment, and a second tap in that moment switched the filter off again, a third
     * on; worse, the browser serves taps before it draws, so nothing was drawn and the tour
     * could not move for as long as they kept tapping (measured on the live site at a sixth
     * of this laptop's speed: 7 seconds of a still screen). So once a control has been
     * pressed, more presses of it do nothing until the tour has answered. `Infinity` until
     * the answer has run, then long enough for a slow phone to draw the next step.
     */
    let nudgedAt = -Infinity;
    let answered: { allow: string | undefined; until: number } | null = null;
    const repeat = () =>
      !!answered && answered.allow === target.current?.allow && performance.now() < answered.until;
    // The page answers the press first, the tour after it: the other way round, "keep
    // Constructive" is already on when its own button toggles it, and goes off again.
    const after = (el: Element) => {
      const mine = { allow: target.current?.allow, until: Infinity };
      answered = mine;
      window.setTimeout(() => {
        press.current(el);
        mine.until = performance.now() + ANSWER_MS;
      }, 0);
    };
    const guard = (e: MouseEvent) => {
      if (!e.isTrusted) return;
      const el = e.target instanceof Element ? e.target : document.documentElement;
      if (ours(el)) {
        // Back, straight after a press: the same control may be pressed again at once.
        answered = null;
        return;
      }
      const plain = !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) && e.type !== 'auxclick';
      if (plain && allowed(el)) {
        if (!repeat()) {
          if (e.type === 'click') after(el);
          return;
        }
        // Every part of the extra tap, so the page spends nothing on it.
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      // ⚠️ Asked last: with nothing open this reads the WHOLE page (16,000 elements on Results),
      // three times a tap, 80 ms each on a slow phone.
      if (supportOpen()) return;
      // "Any stock can be tapped": a small button inside a row (its rating, an ⓘ) opens the
      // row too, and the ⓘ in the column heading sorts the column.
      const row = plain && e.type === 'click' && !panel ? rowOf(el, target.current?.allow) : null;
      // Dragging the page's own scrollbar is scrolling, not a press.
      if (el === document.documentElement && e.type !== 'click') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (row) {
        if (repeat()) return;
        row.click();
        after(row);
        return;
      }
      if (e.type === 'click' && !panel && performance.now() - nudgedAt > NUDGE_EVERY_MS) {
        nudgedAt = performance.now();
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
        if ((e.key !== 'Enter' && e.key !== ' ') || !active.matches('th')) return;
        if (!repeat()) return after(active);
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (!panel && SCROLL_KEYS.includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    // Scrolling under a full window would move a page nobody can see.
    const hold = (e: Event) => {
      if (!supportOpen() && !(e.target instanceof Element && e.target.closest('.tour-panel'))) {
        e.preventDefault();
      }
    };
    // ⚠️ Only while a full window is up. A listener that may cancel a swipe makes the phone
    // wait for the page's code before every scroll, so scrolling a busy page stuttered all
    // through the tour for a rule that applies only to the windows.
    const kinds = ['pointerdown', 'mousedown', 'click', 'dblclick', 'auxclick'] as const;
    for (const k of kinds) window.addEventListener(k, guard, true);
    window.addEventListener('keydown', onKey, true);
    if (panel) {
      window.addEventListener('wheel', hold, { passive: false });
      window.addEventListener('touchmove', hold, { passive: false });
    }
    return () => {
      for (const k of kinds) window.removeEventListener(k, guard, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('wheel', hold);
      window.removeEventListener('touchmove', hold);
    };
  }, [root, ring, target, nudge, panel]);

  // A pop-up on the page closes when it is pressed or focused outside. The card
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
