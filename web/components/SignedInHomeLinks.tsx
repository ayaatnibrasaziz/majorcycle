'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { SESSION_COOKIE } from '@/components/landing/SignedInRedirect';
import { POST_AUTH_HOME } from '@/lib/url';

/**
 * Is this link a way to the home page (`/`, `/#how-it-works`, …) on this site?
 * Exported so e2e/signed-in-home-links.spec.ts can drive it.
 */
export function isHomeLink(a: HTMLAnchorElement, origin: string): boolean {
  if (a.target && a.target !== '_self') return false;
  if (a.hasAttribute('download')) return false;
  let url: URL;
  try {
    url = new URL(a.href, origin);
  } catch {
    return false;
  }
  return url.origin === origin && url.pathname === '/';
}

/**
 * A signed-in reader who clicks "Home", "How it works" or the logo on a public page
 * goes straight to Browse (owner, 2026-12-06).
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
    if (SESSION_COOKIE.test(document.cookie)) router.prefetch(POST_AUTH_HOME);
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || !isHomeLink(a, location.origin)) return;
      if (!SESSION_COOKIE.test(document.cookie)) return;
      e.preventDefault();
      router.push(POST_AUTH_HOME);
    };
    // Capture phase on the document runs before React's own click handler on its
    // root, so next/link sees `defaultPrevented` and stands aside.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [router]);
  return null;
}
