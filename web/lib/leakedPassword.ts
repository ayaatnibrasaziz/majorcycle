'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * "Is this password on the public list of leaked ones?", asked WHILE the reader is still
 * on the form (owner, 2026-12-24). Supabase asks the same list when the account is made
 * and still has the last word; until now that was the first a reader heard of it, after
 * pressing the button. Between 19 and 24 December, nine presses were refused that way.
 *
 * ⚠️ THE PASSWORD NEVER LEAVES THE BROWSER. It is turned into a SHA-1 fingerprint here
 * and only the first 5 of its 40 characters are sent, a piece shared by about a thousand
 * leaked passwords. The answer is every ending with that beginning, and the match is
 * made here (Have I Been Pwned's "range" method, the one Supabase uses).
 *
 * ⚠️ NO ANSWER IS `null`, never "fine" and never "leaked" (CLAUDE.md 11e): a failed check
 * says nothing and stops nobody, because Supabase checks again.
 */
export const PREFIX_LENGTH = 5;
/** How much of each ending the server returns: a false match is about 1 in 10^11. */
export const SUFFIX_LENGTH = 12;
/** Below this the form refuses the password anyway. */
const MIN_LENGTH = 8;
/** Long enough that a normal typist is asked about once, at the end. */
const PAUSE_MS = 600;

async function fingerprint(password: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export async function isLeakedPassword(password: string): Promise<boolean | null> {
  try {
    const hash = await fingerprint(password);
    const res = await fetch('/api/password-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: hash.slice(0, PREFIX_LENGTH) }),
    });
    if (!res.ok) return null;
    const { endings } = (await res.json()) as { endings: string[] };
    return endings.includes(hash.slice(PREFIX_LENGTH, PREFIX_LENGTH + SUFFIX_LENGTH));
  } catch {
    return null;
  }
}

/**
 * `leaked` for the password in the box right now; it drops the moment the box changes.
 * `checkNow` is for leaving the box. `skip` is for a password we made ourselves.
 */
export function useLeakedPassword(password: string, skip: boolean, onLeaked: () => void) {
  const [leakedValue, setLeakedValue] = useState<string | null>(null);
  const asked = useRef<string | null>(null);
  const told = useRef(onLeaked);
  useEffect(() => {
    told.current = onLeaked;
  });

  const checkNow = useCallback(() => {
    if (skip || password.length < MIN_LENGTH || asked.current === password) return;
    asked.current = password;
    void isLeakedPassword(password).then((leaked) => {
      // They typed on while we asked: this answer is about a password that is gone.
      if (asked.current !== password) return;
      if (leaked === null) asked.current = null;
      if (leaked) {
        setLeakedValue(password);
        told.current();
      }
    });
  }, [password, skip]);

  useEffect(() => {
    const t = window.setTimeout(checkNow, PAUSE_MS);
    return () => window.clearTimeout(t);
  }, [checkNow]);

  return { leaked: password !== '' && leakedValue === password, checkNow };
}
