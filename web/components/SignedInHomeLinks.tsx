'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { SESSION_COOKIE } from '@/components/landing/SignedInRedirect';
import { POST_AUTH_HOME, PRICING_PATH, SIGNED_IN_PRICING_HOME } from '@/lib/url';

/** The link's address on this site, or null: another site, a new tab, a download. */
function sameSitePath(a: HTMLAnchorElement, origin: string): string | null {
  if (a.target && a.target !== '_self') return null;
  if (a.hasAttribute('download')) return null;
  let url: URL;
  try {
    url = new URL(a.href, origin);
  } catch {
    return null;
  }
  return url.origin === origin ? url.pathname : null;
}

/**
 * Where a SIGNED-IN reader's click on this link should land, or null to leave the
 * click alone. Two public pages send a signed-in reader elsewhere, and both did it
 * only after the address had changed and the public page had started to draw:
 *   - the home page → Browse (owner, 2026-12-06);
 *   - Pricing → the account page (owner, 2026-12-07: the address became /pricing
 *     over an empty page for up to a few seconds before the account page arrived).
 * Exact paths only, never a prefix. Exported for the same spec.
 */
export function signedInDestination(a: HTMLAnchorElement, origin: string): string | null {
  const path = sameSitePath(a, origin);
  if (path === '/') return POST_AUTH_HOME;
  if (path === PRICING_PATH) return SIGNED_IN_PRICING_HOME;
  return null;
}

/**
 * A signed-in reader who clicks "Home", "How it works" or the logo on a public page
 * goes straight to Browse (owner, 2026-12-06), and one who clicks "Pricing" goes
 * straight to their account page (owner, 2026-12-07) — `signedInDestination` above.
 *
 * Why this exists: `/` sends a signed-in reader to Browse with a script that runs
 * while the browser READS the page (SignedInRedirect). A click inside the site does
 * not read a new page — Next swaps the content in — so that script never ran, the
 * landing page was drawn, and the React fallback redirected a few seconds later.
 * Catching the click before Next sees it means the landing is never drawn at all.
 *
 * One listener for every link, so the logo, the header, the footer and a "See how it
 * works" inside an article are all covered without each knowing about sessions. It
 * asks only whether a session cookie exists, exactly as SignedInRedirect does.
 */
export function SignedInHomeLinks() {
  const router = useRouter();
  useEffect(() => {
    if (SESSION_COOKIE.test(document.cookie)) {
      router.prefetch(POST_AUTH_HOME);
      router.prefetch(SIGNED_IN_PRICING_HOME);
    }
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      const to = a ? signedInDestination(a, location.origin) : null;
      if (!to) return;
      if (!SESSION_COOKIE.test(document.cookie)) return;
      e.preventDefault();
      router.push(to);
    };
    // Capture phase on the document runs before React's own click handler on its
    // root, so next/link sees `defaultPrevented` and stands aside.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [router]);
  return null;
}
