'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * True from `px` wide up, once hydrated; false on the server and on a first paint.
 *
 * Only for a choice that cannot be made in CSS — which KIND of pop-up opens (a card,
 * a sheet, a dropdown). Anything that can be shown or hidden by a media query should
 * be, so the first paint is already right.
 */
/**
 * The same question, answered from the very first client render: `null` only where it
 * cannot be known (the server, and the hydration pass that must match it).
 *
 * For a page that builds two layouts of the same list and hides one with CSS: knowing
 * the width up front lets it build only the one the reader sees. The Results list for
 * 200 companies is about 8,000 elements per layout, and a mid-range phone spent most of
 * a second building the table it then hid (2026-12-18).
 */
export function useMinWidthNow(px: number): boolean | null {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(`(min-width: ${px}px)`);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    },
    () => window.matchMedia(`(min-width: ${px}px)`).matches,
    () => null,
  );
}

export function useMinWidth(px: number): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${px}px)`);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [px]);
  return matches;
}
