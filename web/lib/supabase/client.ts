import { createBrowserClient as _createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

function requireEnv(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

// One client per browser tab. Creating a fresh client on every call spins up a
// new GoTrueClient — each with its own auto-refresh loop — all sharing the same
// cookie storage. Those loops race on refresh-token rotation: one rotates the
// token, the others (and the SSR middleware) are left holding an already-used
// token, the refresh 401s, and the whole session is invalidated (intermittent,
// unrecoverable sign-outs). Memoising at module scope means every Client Component
// shares ONE instance and one refresh loop. The module re-evaluates per full page
// load, so each navigation still starts from the current cookies.
let _browserClient: SupabaseClient | null = null;

/*
 * THE LAST SIGN-UP REPLY, as Supabase sent it (2026-12-04).
 *
 * When an email needs confirming, Supabase's sign-up endpoint answers with the bare
 * user record — and auth-js 2.106 reads only `body.user`, so `signUp()` hands us
 * `user: null` and drops the one field that says "this address already has an
 * account" (an EMPTY `identities` list; see `signUpFoundExistingAccount`). Measured:
 * with the library alone, an existing address and a brand-new one look identical.
 *
 * So this client's fetch keeps a COPY of the sign-up reply body. It changes nothing
 * the library sees, holds no session or token (the reply carries none when
 * confirmation is required), and is read and cleared once by the sign-up form.
 */
let lastSignUpReply: unknown = null;

const SIGNUP_PATH = /\/auth\/v1\/signup(?:\?|$)/;

async function fetchKeepingSignUpReply(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const res = await globalThis.fetch(input, init);
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (SIGNUP_PATH.test(url)) {
    try {
      lastSignUpReply = res.ok ? await res.clone().json() : null;
    } catch {
      lastSignUpReply = null;
    }
  }
  return res;
}

/** The user record from the last sign-up reply, once, then forgotten. */
export function takeSignUpReplyUser(): { identities?: unknown[] | null } | null {
  const body = lastSignUpReply as { user?: unknown } | null;
  lastSignUpReply = null;
  if (!body || typeof body !== 'object') return null;
  const user = (body.user ?? body) as { identities?: unknown[] | null };
  return typeof user === 'object' && user !== null ? user : null;
}

/** Browser singleton — safe to use in Client Components. */
export function createBrowserClient(): SupabaseClient {
  if (_browserClient) return _browserClient;
  _browserClient = _createBrowserClient(
    requireEnv(
      'NEXT_PUBLIC_SUPABASE_URL',
      process.env['NEXT_PUBLIC_SUPABASE_URL']
    ),
    requireEnv(
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']
    ),
    { global: { fetch: fetchKeepingSignUpReply } }
  );
  return _browserClient;
}
