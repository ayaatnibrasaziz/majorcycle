'use client';

import { useEffect } from 'react';

/**
 * The browser Supabase client, loaded AFTER the sign-in forms are on screen.
 *
 * ⚠️ WHY (2026-12-23). The library is ~240 KB of code. Imported at the top of the forms,
 * it had to be unpacked between the tap on "Sign up free" and the form appearing:
 * a 150 ms freeze on a mid-range phone, on the one step every ad visitor takes. Nothing
 * in the form needs it until the reader presses a button, so it is fetched once the form
 * is up and awaited on the press. CLAUDE.md 11x: every form on the page must use this,
 * or one top-level import brings the whole thing back (e2e/signup-speed.spec.ts).
 */
type SupabaseModule = typeof import('./client');

let loading: Promise<SupabaseModule> | null = null;

export function loadSupabase(): Promise<SupabaseModule> {
  loading ??= import('./client').catch((err: unknown) => {
    // A dropped connection must not be remembered: the next press tries again.
    loading = null;
    throw err;
  });
  return loading;
}

/** What a form says when the library itself could not be fetched. */
export const CLIENT_LOAD_FAILED =
  'We could not reach MajorCycle. Check your connection and try again.';

/** Fetch it while the reader is still typing, once the phone has a quiet moment. */
export function useWarmSupabase(): void {
  useEffect(() => {
    const warm = () => void loadSupabase().catch(() => {});
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(warm, 1200);
    return () => window.clearTimeout(id);
  }, []);
}
