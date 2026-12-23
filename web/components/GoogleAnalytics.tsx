'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

import { applyOptOutFromHash, installAnalytics, trackPageView } from '@/lib/analytics';
import { installMetaPixel, thisAdClickNote, trackMetaPageView } from '@/lib/metaPixel';
import { reportBrowserNote } from '@/lib/sentryLater';
import { whenLoaded } from '@/lib/whenLoaded';

/** Counted from when React is ready, so the tags still never compete with the page itself. */
const LOAD_CAP_MS = 4000;

/**
 * Google Analytics, loaded AFTER the page and only on the live host (lib/analytics.ts).
 * The Meta pixel (lib/metaPixel.ts) rides the same two moments — first clean page,
 * then every path change — and guards itself the same way; it is a no-op until
 * `NEXT_PUBLIC_META_PIXEL_ID` is set at build time.
 *
 * Page views are sent here, by hand, on every path change. The tag is installed on the
 * first page whose address is safe to share (`isShareableAddress`): a reader who lands
 * on `/login?next=…` is not counted on that page, and is counted from their next move
 * onward. The tag's own first hit sends the raw address, so it must never load on a
 * page that has one.
 *
 * ⚠️ `usePathname`, not `useSearchParams`: reading the query here would force every
 * page under the root layout out of static rendering (11s). `window.location` is read
 * at the moment of each attempt instead.
 */
export function GoogleAnalytics() {
  const pathname = usePathname();
  const ready = useRef(false);
  const loaded = useRef(false);
  const metaReady = useRef(false);

  useEffect(() => {
    // `#analytics-off` / `#analytics-on` — the owner's "don't count this browser" switch.
    applyOptOutFromHash(window.location.hash);
    // Read now: the reader may have moved on by the time the tags start.
    const adNote = thisAdClickNote();
    const start = () => {
      loaded.current = true;
      // ⚠️ `timeout`: without one, "idle" on a slow phone meant "after the page has
      // finished all its work" — measured at ~10 s on /signup (slow-4G, 2026-12-02),
      // so a visitor from an ad who left sooner was never counted by either tag and
      // Meta reported 1 landing-page view for 33 clicks. One second is enough to keep
      // the tags behind the page's own first paint and hydration.
      const idle =
        (window as Window & {
          requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
        }).requestIdleCallback;
      const soon = (cb: () => void) =>
        idle ? idle(cb, { timeout: 1000 }) : window.setTimeout(cb, 1);
      soon(() => {
        // The install sends this page's view itself (lib/analytics.ts, `config`).
        if (!ready.current && installAnalytics()) ready.current = true;
        // The install sends this page's PageView itself.
        if (!metaReady.current && installMetaPixel()) metaReady.current = true;
        if (adNote) reportBrowserNote('Ad click arrived in an unexpected shape', adNote);
      });
    };
    return whenLoaded(start, LOAD_CAP_MS);
  }, []);

  useEffect(() => {
    if (metaReady.current) trackMetaPageView();
    else if (loaded.current && installMetaPixel()) metaReady.current = true;
    if (ready.current) {
      trackPageView();
      return;
    }
    // Not installed yet because the landing address was not shareable: try again now
    // that the reader has moved. The install sends this page's view itself.
    if (loaded.current && installAnalytics()) ready.current = true;
  }, [pathname]);

  return null;
}
