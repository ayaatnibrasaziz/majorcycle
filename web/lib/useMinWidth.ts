'use client';

import { useEffect, useState } from 'react';

/**
 * True from `px` wide up, once hydrated; false on the server and on a first paint.
 *
 * Only for a choice that cannot be made in CSS — which KIND of pop-up opens (a card,
 * a sheet, a dropdown). Anything that can be shown or hidden by a media query should
 * be, so the first paint is already right.
 */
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
