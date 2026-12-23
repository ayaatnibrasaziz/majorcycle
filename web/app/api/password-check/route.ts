import { NextResponse } from 'next/server';

import { reportIssue } from '@/lib/observability';

/**
 * The leaked-password list, one slice at a time (lib/leakedPassword.ts, which explains
 * why no password is ever sent here).
 *
 * Through our server rather than straight from the browser, so the list's owner never
 * receives a visitor's IP address and no new origin joins the security policy. A POST,
 * so the 5 characters are in a body and not in a request log. Public by design: the
 * reader has no account yet, and the answer is the same public data for everyone.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' } as const;
const LIST = 'https://api.pwnedpasswords.com/range/';
const LIMIT_MS = 3000;
// Kept in step with lib/leakedPassword.ts by e2e/early-password-check.spec.ts: that file
// is browser code, and importing a constant from it here would hand us a client reference.
const PREFIX = /^[0-9A-F]{5}$/;
const SUFFIX_LENGTH = 12;

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const prefix = (body as { prefix?: unknown } | null)?.prefix;
  if (typeof prefix !== 'string' || !PREFIX.test(prefix)) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400, headers: NO_STORE });
  }
  try {
    const res = await fetch(`${LIST}${prefix}`, { signal: AbortSignal.timeout(LIMIT_MS), cache: 'no-store' });
    if (!res.ok) throw new Error(`list answered ${res.status}`);
    const endings = (await res.text()).split('\n').map((line) => line.slice(0, SUFFIX_LENGTH));
    // An empty or changed answer must not read as "not leaked".
    if (!endings[0] || !/^[0-9A-F]{12}$/.test(endings[0])) throw new Error('list answered in another shape');
    return NextResponse.json({ endings }, { headers: NO_STORE });
  } catch (cause) {
    reportIssue('password-check: could not read the list', { cause, level: 'warning' });
    return NextResponse.json({ error: 'Unavailable' }, { status: 503, headers: { ...NO_STORE, 'Retry-After': '5' } });
  }
}
