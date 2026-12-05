'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { POST_AUTH_HOME } from '@/lib/url';

/**
 * Supabase's session cookie: `sb-<project>-auth-token`, or `…-auth-token.0` when it is
 * split into chunks. NOT `…-auth-token-code-verifier`, which exists mid-sign-in before
 * there is any session. Exported so e2e/proxy-free.spec.ts can drive it.
 */
export const SESSION_COOKIE = /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.0)?=/;

/**
 * "Already signed in → go to Browse" for the home page (owner, 2026-12-04).
 *
 * `/` is served straight from the CDN now, without `proxy.ts` (lib/pagePolicy.ts says
 * why), so the gatekeeper can no longer do this before the page is sent. A prebuilt
 * page cannot know who is reading it, so the browser does it instead.
 *
 * It only asks whether a session cookie EXISTS, never whether it is valid: an expired
 * one goes to /stocks, where the gatekeeper refreshes it or sends the reader to sign
 * in — the same place an expired session went before. Reads no data, sends nothing.
 */
export function SignedInRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (SESSION_COOKIE.test(document.cookie)) router.replace(POST_AUTH_HOME);
  }, [router]);
  return null;
}
