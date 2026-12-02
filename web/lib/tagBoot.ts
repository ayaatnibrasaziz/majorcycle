/**
 * The tag boot: starts Meta's pixel from the page's <head>, before React has started
 * (2026-12-02).
 *
 * ── Why ──────────────────────────────────────────────────────────────────────
 * Meta's "landing page view" is counted only when its pixel fires in the browser.
 * Started by React (components/GoogleAnalytics.tsx) the pixel could not even begin
 * downloading until the page had loaded, and its PageView went out at ~9.5 s on
 * Lighthouse's slow-4G profile (live /signup) — Meta reported 1 landing-page view for
 * 33 ad clicks. Meta's own instructions put the base code in the <head> "between the
 * opening and closing head tags" so it starts with the page.
 *
 * ── Why Meta only, and Google stays where it was ─────────────────────────────
 * Measured on the production build behind a throttled network (slow 4G, 4x CPU),
 * medians of 3–4 runs, rounds interleaved so every arm saw the same machine
 * (2026-12-02/03):
 *
 *                                Meta PageView    page hydrated    first paint
 *    no head boot                   7.2 s            3.7 s            1.7 s
 *    boot starts Meta + Google      5.8 s            6.4 s  ✗         1.9 s
 *    boot starts Meta only          4.0–4.2 s        4.3–4.5 s        1.7–1.8 s
 *    Meta at first paint            4.1–4.7 s        4.1–5.0 s        1.7–1.9 s  (no better)
 *
 * Both tags at once put ~320 KB of vendor script on a slow line at the same moment as
 * the app's own code, and the sign-up form came alive two seconds later — a cost paid
 * by every visitor to buy a number. Meta alone (~150 KB) is the ad metric we are judged
 * on, and moves it ~3 s for ~0.6 s of hydration; first paint does not move. Google keeps starting after `load`
 * (components/GoogleAnalytics.tsx), exactly as before. A low fetch priority on Meta's
 * script was tried and changed nothing: it is a different origin, so the browser has
 * no shared queue to put it behind.
 *
 * ── What it is ───────────────────────────────────────────────────────────────
 * Compiled by esbuild (scripts/build-tag-boot.mjs) into one small same-origin file,
 * public/tag-boot.js, loaded async in <head> by app/layout.tsx. It calls the SAME
 * install function the app uses, so every gate — live host only, address and referrer
 * carry nothing but campaign tags or fbclid, the owner's opt-out (and `#analytics-off`),
 * no pixel in a European time zone, a valid pixel id — is the one in lib/metaPixel.ts
 * and lib/analytics.ts, compiled, not copied (CLAUDE.md 11c).
 *
 * ── Security ─────────────────────────────────────────────────────────────────
 * Nothing in the Content-Security-Policy changes: a script with a `src` on our own
 * origin is allowed by `'self'` on every page, prerendered or per-request (11u), and
 * the pixel script it adds is the one already allowed for the app's pixel. The proxy
 * lets exactly this file through to signed-out visitors (proxy.ts matcher), because
 * an ad visitor is signed out.
 *
 * The install is idempotent: when React's loader runs later it finds `window.fbq`
 * already there and sends nothing twice; it remains the fallback, and the page-view
 * sender for every later client-side move.
 */
import { applyOptOutFromHash } from '@/lib/analytics';
import { installMetaPixel } from '@/lib/metaPixel';

try {
  applyOptOutFromHash(window.location.hash);
  installMetaPixel();
} catch {
  // Measurement must never break the page.
}
