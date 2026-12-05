// ⚠️ RELATIVE imports, here and in every module this one reaches (analytics, metaPixel):
// next.config.ts imports this file, and Next's config loader resolves the `@/` alias only
// in the config file itself, not in what it imports — the dev server would not start.
import { GA_CSP } from './analytics';
import { META_CSP, META_PIXEL_ID, metaPixelIdValid } from './metaPixel';
import { contentSecurityPolicy } from './csp';
import { PREFERRED_SOURCE, usesPreferredSource } from './preferredSource';
import { turnstileCspOrigin } from './turnstile';
import { SITE_ORIGIN } from './url';

/**
 * The page policy, built in ONE place for both of its senders (CLAUDE.md 11c).
 *
 * `proxy.ts` sends it on every request that goes through the gatekeeper, with a
 * per-request nonce where the route renders per request. `next.config.ts` sends it
 * on the PROXY-FREE pages below, which never reach the gatekeeper at all. Two
 * senders of one string is only safe while both call this function: a second copy
 * of the inputs would drift the first time an origin is added.
 */

/** GA's origins, plus Meta's when the pixel is configured (one merge, built once). */
const ANALYTICS_CSP = metaPixelIdValid(META_PIXEL_ID)
  ? {
      script: [...GA_CSP.script, ...META_CSP.script],
      connect: [...GA_CSP.connect, ...META_CSP.connect],
      img: [...GA_CSP.img, ...META_CSP.img],
    }
  : GA_CSP;

export function pagePolicy(pathname: string, nonce: string | null): string {
  return contentSecurityPolicy({
    nonce,
    dev: process.env.NODE_ENV !== 'production',
    supabaseUrl: process.env['NEXT_PUBLIC_SUPABASE_URL'],
    siteOrigin: SITE_ORIGIN,
    // Undefined until error monitoring is configured; then exactly one derived origin.
    sentryDsn: process.env['NEXT_PUBLIC_SENTRY_DSN'],
    // `null` unless this is an /articles page AND the button is switched on.
    preferredSourceOrigin: usesPreferredSource(pathname) ? PREFERRED_SOURCE.origin : null,
    // On EVERY page while the site key is set: a click on a link keeps the policy
    // of the page the reader started on (lib/turnstile.ts says why).
    turnstileOrigin: turnstileCspOrigin(),
    analytics: ANALYTICS_CSP,
  });
}

/**
 * Pages served STRAIGHT FROM THE CDN, without the gatekeeper (owner, 2026-12-04).
 *
 * Why: `proxy.ts` runs as a function in Virginia (iad1), so every request it matches,
 * even for a page that is a prebuilt file cached next to the reader, first travelled
 * to the United States and back — and a sleeping function took 3–7 s to answer.
 * Measured from Australia: `X-Vercel-Id: syd1::iad1`. The Meta ads send Filipino
 * phones to `/`, where that hop was most of the wait.
 *
 * Every page here is PRERENDERED (`pnpm check:render-modes`), the same bytes for every
 * visitor, and reads no session — so the gatekeeper had nothing to decide on them
 * except three things, each now handled or knowingly given up:
 *   • the Content-Security-Policy → `next.config.ts` sends `pagePolicy()` here;
 *   • "already signed in → go to Browse" on `/` → `SignedInRedirect` on the page;
 *   • the Tor block → GIVEN UP on these read-only pages, deliberately. The fake
 *     sign-ups it exists for need `/signup` and `/login`, which keep it.
 *
 * ⚠️ NOT here, on purpose: `/pricing` (redirects a signed-in reader, so it is dynamic),
 * `/contact` (its form posts to its own path and keeps the Tor block), and every
 * auth page. ⚠️ The proxy's `matcher` cannot import this list (Next reads it as a
 * literal), so `e2e/proxy-free.spec.ts` tests the matcher against it in BOTH
 * directions.
 *
 * Each entry is a `next.config` header `source`, plus one real path to compute its
 * policy from (the /articles policy differs when the Preferred Sources button is on).
 */
export const PROXY_FREE_SOURCES: ReadonlyArray<{ source: string; example: string }> = [
  { source: '/', example: '/' },
  { source: '/learn', example: '/learn' },
  { source: '/learn/:path*', example: '/learn/x' },
  { source: '/articles', example: '/articles' },
  { source: '/articles/:path*', example: '/articles/x' },
  { source: '/terms', example: '/terms' },
  { source: '/privacy', example: '/privacy' },
  { source: '/disclaimer', example: '/disclaimer' },
];
