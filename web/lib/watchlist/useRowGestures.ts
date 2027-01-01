'use client';

import { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

/**
 * Moving and removing rows by hand: drag up or down with a mouse, or hold to lift a row on
 * a touch screen; push it left with either for Remove. The page still scrolls under a normal finger move.
 *
 * It moves the elements directly rather than through React state, so a drag stays smooth
 * on a slow phone. React hears about it once, when the reader lets go. Keyboard and
 * screen-reader ways of doing both live on the row itself.
 */
const HOLD_MS = 350;
const SLOP = 8;
export const SWIPE_OPEN = 96;
const EDGE = 90;

interface Options {
  /** The element itself, not a ref: a search removes the list and draws a new one. */
  list: HTMLUListElement | null;
  onMove: (from: number, to: number) => void;
  onSwipe: (ticker: string | null) => void;
}

export function useRowGestures({ list, onMove, onSwipe }: Options): void {
  const latest = useRef({ onMove, onSwipe });
  useEffect(() => {
    latest.current = { onMove, onSwipe };
  });

  useEffect(() => {
    const ul = list;
    if (!ul) return;

    let mode: 'none' | 'wait' | 'drag' | 'swipe' = 'none';
    let row: HTMLElement | null = null;
    let card: HTMLElement | null = null;
    let pointer = -1;
    let touch = false;
    let x0 = 0;
    let y0 = 0;
    let yNow = 0;
    let scroll0 = 0;
    let swipe0 = 0;
    let timer = 0;
    let frame = 0;
    let rows: HTMLElement[] = [];
    let tops: number[] = [];
    let heights: number[] = [];
    let from = 0;
    let to = 0;

    const reset = () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      mode = 'none';
      row = null;
      card = null;
      pointer = -1;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', cancel);
    };

    // The click a browser sends after a drag or a swipe must not open the stock.
    const eatClick = () => {
      const stop = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
      };
      window.addEventListener('click', stop, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 60);
    };

    const lift = () => {
      if (!row) return;
      rows = Array.from(ul.children) as HTMLElement[];
      if (rows.length < 2) return reset();
      mode = 'drag';
      latest.current.onSwipe(null);
      tops = rows.map((r) => r.offsetTop);
      heights = rows.map((r) => r.offsetHeight);
      from = to = rows.indexOf(row);
      scroll0 = window.scrollY;
      ul.dataset['dragging'] = '';
      row.dataset['lifted'] = '';
      if (touch) navigator.vibrate?.(10);
      place();
      frame = requestAnimationFrame(tick);
    };

    const place = () => {
      if (!row) return;
      const lo = -tops[from]!;
      const hi = tops.at(-1)! + heights.at(-1)! - tops[from]! - heights[from]!;
      const dy = Math.max(lo - 6, Math.min(hi + 6, yNow - y0 + window.scrollY - scroll0));
      row.style.transform = `translateY(${dy}px) scale(1.015)`;
      const top = tops[from]! + dy;
      const bottom = top + heights[from]!;
      to = from;
      rows.forEach((r, i) => {
        if (i === from) return;
        const mid = tops[i]! + heights[i]! / 2;
        let shift = 0;
        if (i > from && bottom > mid) {
          shift = -heights[from]!;
          to = Math.max(to, i);
        } else if (i < from && top < mid) {
          shift = heights[from]!;
          to = Math.min(to, i);
        }
        r.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };

    // A long list scrolls itself while a row is held near the top or bottom of the screen.
    const tick = () => {
      if (mode !== 'drag') return;
      const over = yNow - (window.innerHeight - EDGE);
      const under = EDGE - yNow;
      if (over > 0) window.scrollBy(0, Math.min(14, over / 4));
      else if (under > 0) window.scrollBy(0, -Math.min(14, under / 4));
      if (over > 0 || under > 0) place();
      frame = requestAnimationFrame(tick);
    };

    const drop = (commit: boolean) => {
      const moved = row;
      const target = commit ? to : from;
      const before = moved?.getBoundingClientRect().top ?? 0;
      const clear = () => {
        for (const r of rows) r.style.transform = '';
        delete ul.dataset['dragging'];
        if (moved) delete moved.dataset['lifted'];
      };
      if (target !== from) flushSync(() => latest.current.onMove(from, target));
      clear();
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (moved && !calm) {
        const dy = before - moved.getBoundingClientRect().top;
        moved.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
      }
    };

    const start = (e: PointerEvent) => {
      if (mode !== 'none' || e.button !== 0 || !e.isPrimary) return;
      const t = e.target as HTMLElement;
      if (t.closest('button')) return;
      row = t.closest<HTMLElement>('[data-row]');
      card = row?.querySelector<HTMLElement>('[data-card]') ?? null;
      if (!row || !card) return;
      touch = e.pointerType !== 'mouse';
      mode = 'wait';
      pointer = e.pointerId;
      x0 = e.clientX;
      y0 = yNow = e.clientY;
      swipe0 = 'swiped' in row.dataset ? -SWIPE_OPEN : 0;
      if (touch) timer = window.setTimeout(lift, HOLD_MS);
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', cancel);
    };

    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer || !row || !card) return;
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;
      yNow = e.clientY;
      if (mode === 'wait') {
        // A mouse moves a row at once; a finger must hold first. Sideways is a swipe for both.
        const sideways = Math.abs(dx) > SLOP && Math.abs(dx) > Math.abs(dy);
        if (!touch && !sideways) {
          if (Math.hypot(dx, dy) > SLOP) lift();
          return;
        }
        if (sideways) {
          window.clearTimeout(timer);
          mode = 'swipe';
          card.style.transition = 'none';
          if (!('swiped' in row.dataset)) latest.current.onSwipe(null);
        } else if (Math.abs(dy) > SLOP) {
          reset(); // the page is scrolling
          return;
        }
      }
      if (mode === 'drag') place();
      if (mode === 'swipe') card.style.transform = `translateX(${Math.min(0, Math.max(-SWIPE_OPEN - 24, swipe0 + dx))}px)`;
    };

    const settleSwipe = (open: boolean) => {
      if (card) {
        card.style.transition = '';
        card.style.transform = '';
      }
      latest.current.onSwipe(open ? (row?.dataset['row'] ?? null) : null);
    };

    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      if (mode === 'drag') {
        eatClick();
        drop(true);
      } else if (mode === 'swipe') {
        eatClick();
        settleSwipe(swipe0 + e.clientX - x0 < -SWIPE_OPEN / 2);
      }
      reset();
    };

    const cancel = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      if (mode === 'drag') drop(false);
      else if (mode === 'swipe') settleSwipe(swipe0 < 0);
      reset();
    };

    // ⚠️ Not passive: once a row is lifted the finger moves the ROW, and only cancelling
    // the touch move stops the browser scrolling the page instead.
    const holdStill = (e: TouchEvent) => {
      if ((mode === 'drag' || mode === 'swipe') && e.cancelable) e.preventDefault();
    };
    const noMenu = (e: Event) => {
      if (touch && mode !== 'none') e.preventDefault();
    };
    const noNative = (e: Event) => e.preventDefault();
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mode === 'drag') {
        eatClick();
        drop(false);
        reset();
      }
    };

    ul.addEventListener('pointerdown', start);
    ul.addEventListener('touchmove', holdStill, { passive: false });
    ul.addEventListener('contextmenu', noMenu);
    ul.addEventListener('dragstart', noNative);
    window.addEventListener('keydown', escape);
    return () => {
      if (mode === 'drag') drop(false);
      reset();
      ul.removeEventListener('pointerdown', start);
      ul.removeEventListener('touchmove', holdStill);
      ul.removeEventListener('contextmenu', noMenu);
      ul.removeEventListener('dragstart', noNative);
      window.removeEventListener('keydown', escape);
    };
  }, [list]);
}
