'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * A page opened from a link starts at its top (owner, 13 Dec).
 *
 * Next keeps the scroll position when the new page is still in view
 * (node_modules/next/dist/docs/.../link.md, `scroll`), so from the bottom of a page a
 * click on Pricing or Contact — both short enough to be "in view" — opened them part
 * way down, while long pages (Articles, Learn, the legal pages) went to the top.
 *
 * Back and Forward are left alone, so they return to where the reader was, and a link
 * to a place on a page (`/#how-it-works`) is left to land on that place.
 */
export function StartAtTop() {
  const pathname = usePathname();
  const first = useRef(true);
  const fromHistory = useRef(false);

  useEffect(() => {
    const onPop = () => {
      fromHistory.current = true;
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (fromHistory.current) {
      fromHistory.current = false;
      return;
    }
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}
