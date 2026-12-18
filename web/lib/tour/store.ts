import { useSyncExternalStore } from 'react';

import type { TourMarket } from '@/lib/tour/progress';

/**
 * What the onboarding tour asks of the pages it stands on, as ONE small value they read.
 * The tour (components/tour/Tour.tsx) writes it; the Screener and Results follow it, so
 * Back, a reload or another device all land on the same screen without replaying clicks.
 * `null` whenever the tour is not running: the pages then behave exactly as they always do.
 */
export interface TourView {
  step: number;
  /** The list chosen at step 3 (null until then, and shown unpressed). */
  market: TourMarket | null;
  /** The stored example stands in for a real screen. */
  example: boolean;
}

let view: TourView | null = null;
const listeners = new Set<() => void>();

export function setTourView(next: TourView | null): void {
  if (view?.step === next?.step && view?.market === next?.market && view?.example === next?.example) return;
  view = next;
  for (const l of listeners) l();
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const read = () => view;
const readServer = () => null;

export function useTourView(): TourView | null {
  return useSyncExternalStore(subscribe, read, readServer);
}

/** Account → Take the tour. The shell's TourHost listens. */
const START = 'mc:tour-start';
export function requestTour(): void {
  window.dispatchEvent(new Event(START));
}
export function onTourRequested(cb: () => void): () => void {
  window.addEventListener(START, cb);
  return () => window.removeEventListener(START, cb);
}
