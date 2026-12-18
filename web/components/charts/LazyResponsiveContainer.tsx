'use client';

import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { ResponsiveContainer } from 'recharts';

/**
 * Recharts' `ResponsiveContainer`, drawn when it is needed rather than all at once.
 *
 * ⚡ Owner, 2026-12-19 ("fix the stock page freeze"). The stock page has seven of these, most
 * in tabs the reader has not opened, and every one was drawn the moment the page arrived:
 * on a mid-range phone that was one freeze of about 2.7 s, during which nothing could be
 * pressed. Now a chart is drawn when it comes within a screen of being seen, and the rest
 * one at a time in the moments the phone is idle, so the page answers at once and every chart
 * is still there by the time anyone opens its tab.
 *
 * Until it is drawn the box keeps its size (the parent sets it, exactly as before), so nothing
 * on the page moves. Printing draws everything first.
 */
/** The downloaded report is read offline, all at once: it draws every chart at once. */
let atOnce = false;
export function drawChartsAtOnce() {
  atOnce = true;
}

const waiting: Array<() => void> = [];
let pumping = false;
function pump() {
  const next = () => {
    const show = waiting.shift();
    show?.();
    if (waiting.length) pump();
    else pumping = false;
  };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(next, { timeout: 1500 });
  else window.setTimeout(next, 60);
}
function whenIdle(show: () => void): () => void {
  waiting.push(show);
  if (!pumping) {
    pumping = true;
    pump();
  }
  return () => {
    const i = waiting.indexOf(show);
    if (i >= 0) waiting.splice(i, 1);
  };
}

export function LazyResponsiveContainer(props: ComponentProps<typeof ResponsiveContainer>) {
  const box = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(atOnce);

  useEffect(() => {
    const el = box.current;
    if (drawn || !el) return;
    const show = () => setDrawn(true);
    // A closed tab's panel is zero tall and clipped, so nothing in it is "near": it waits for
    // the idle queue, or for its tab to open.
    const seen = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && show(), {
      rootMargin: '100% 0px',
    });
    seen.observe(el);
    const cancel = whenIdle(show);
    window.addEventListener('beforeprint', show);
    return () => {
      seen.disconnect();
      cancel();
      window.removeEventListener('beforeprint', show);
    };
  }, [drawn]);

  return (
    <div ref={box} style={{ width: '100%', height: '100%' }}>
      {drawn && <ResponsiveContainer {...props} />}
    </div>
  );
}
