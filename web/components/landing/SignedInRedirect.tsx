'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { POST_AUTH_HOME } from '@/lib/url';
import { useHydrated } from '@/lib/useHydrated';

/**
 * Supabase's session cookie: `sb-<project>-auth-token`, or `…-auth-token.0` when it is
 * split into chunks. NOT `…-auth-token-code-verifier`, which exists mid-sign-in before
 * there is any session. Exported so e2e/proxy-free.spec.ts can drive it.
 */
export const SESSION_COOKIE = /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.0)?=/;

/**
 * The redirect as a script the browser runs WHILE IT READS THE PAGE, before anything is
 * drawn (owner, 2026-12-05: the landing flashed for a split second before Browse).
 *
 * Waiting for React meant the whole landing page was painted first, and on a slow phone
 * for several seconds. This runs the instant the parser reaches it: it hides the page
 * (a <style> added to <head>, which React 19 tolerates, unlike an attribute on <html>)
 * and replaces the address, so Back does not return to a page that only bounces.
 *
 * Built from SESSION_COOKIE and POST_AUTH_HOME, never retyped (CLAUDE.md 11c). Inline is
 * allowed here because `/` is prerendered and its policy carries 'unsafe-inline'
 * (lib/csp.ts); costs nothing for a signed-out visitor — one regex, no request.
 */
export const EARLY_REDIRECT_JS =
  `try{if(${SESSION_COOKIE.toString()}.test(document.cookie)){` +
  `var s=document.createElement('style');s.textContent='html{visibility:hidden}';` +
  `document.head.appendChild(s);location.replace(${JSON.stringify(POST_AUTH_HOME)})}}catch(e){}`;

/**
 * "Already signed in → go to Browse" for the home page (owner, 2026-12-04).
 *
 * `/` is served straight from the CDN now, without `proxy.ts` (lib/pagePolicy.ts says
 * why), so the gatekeeper can no longer do this before the page is sent. A prebuilt
 * page cannot know who is reading it, so the browser does it instead — first with the
 * early script above, and again from React as a fallback.
 *
 * It only asks whether a session cookie EXISTS, never whether it is valid: an expired
 * one goes to the Screener (POST_AUTH_HOME), where the gatekeeper refreshes it or sends the reader to sign
 * in — the same place an expired session went before. Reads no data, sends nothing.
 */
export function SignedInRedirect() {
  const router = useRouter();
  const hydrated = useHydrated();
  useEffect(() => {
    if (SESSION_COOKIE.test(document.cookie)) router.replace(POST_AUTH_HOME);
  }, [router]);
  // The script only belongs in the SERVER's HTML, where the browser runs it while
  // reading the page. Reaching `/` by a click inside the site mounts this in the
  // browser instead, where React never runs a <script> and says so in the console
  // ("Encountered a script tag…", owner 12 Dec). There the effect above redirects, so
  // the tag is dropped once hydrated (useHydrated is false on the server and during
  // hydration, so the server HTML and the first browser render still match).
  if (hydrated) return null;
  // suppressHydrationWarning: the browser has already run it; React must leave it be.
  return <script dangerouslySetInnerHTML={{ __html: EARLY_REDIRECT_JS }} suppressHydrationWarning />;
}
