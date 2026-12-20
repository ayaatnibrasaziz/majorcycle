'use client';

import { useEffect, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import type { ResponsiveContainer } from 'recharts';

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
  void loadRecharts();
}

/** The Recharts parts, once loaded (components/charts/rechartsParts.ts says why it is loaded late). */
export type RechartsParts = typeof import('./rechartsParts');
let parts: RechartsParts | null = null;
let loading: Promise<RechartsParts> | null = null;
export function loadRecharts(): Promise<RechartsParts> {
  loading ??= import('./rechartsParts').then((m) => (parts = m));
  return loading;
}

/** The parts when `want` is true and they have arrived; null until then. */
function useRecharts(want: boolean): RechartsParts | null {
  const [loaded, setLoaded] = useState<RechartsParts | null>(parts);
  useEffect(() => {
    if (loaded || !want) return;
    let live = true;
    // A failed download (offline, a deploy replaced the file) leaves the box empty rather
    // than throwing, exactly as an undrawn chart looks; the next mount tries again.
    loadRecharts().then(
      (m) => live && setLoaded(m),
      () => {
        loading = null;
      },
    );
    return () => {
      live = false;
    };
  }, [loaded, want]);
  return loaded;
}

/**
 * Draws `children(R)` as soon as the Recharts parts have loaded, and `fallback` until then.
 * For a chart that is drawn at once (the Opportunity Map, the ownership donut) rather than
 * when it nears the screen.
 */
export function WithRecharts({
  children,
  fallback = null,
  onReady,
}: {
  children: (R: RechartsParts) => ReactNode;
  fallback?: ReactNode;
  /** Called once the chart has been drawn, for a parent that measures it. */
  onReady?: () => void;
}) {
  const R = useRecharts(true);
  // Runs again whenever a parent passes a new callback; telling it twice is harmless.
  useEffect(() => {
    if (R) onReady?.();
  }, [R, onReady]);
  return <>{R ? children(R) : fallback}</>;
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

type ContainerProps = Omit<ComponentProps<typeof ResponsiveContainer>, 'children'> & {
  /** The chart, built from the loaded parts: `{(R) => <R.BarChart>…</R.BarChart>}`. */
  children: (R: RechartsParts) => ReactElement;
};

export function LazyResponsiveContainer({ children, ...props }: ContainerProps) {
  const box = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(atOnce);
  const R = useRecharts(drawn);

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
      {drawn && R && <R.ResponsiveContainer {...props}>{children(R)}</R.ResponsiveContainer>}
    </div>
  );
}
