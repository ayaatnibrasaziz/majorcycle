'use client';

import { useState } from 'react';

import { track } from '@/lib/analytics';
import { tickerToUrlParts } from '@/lib/ticker';
import type { RequestStatus } from '@/lib/types';

/**
 * Requesting a ticker, in ONE place (simplify plan, Stage 6): the Stocks search's "Not
 * covered yet" card and the Results "couldn't be scored" strip both queue a ticker
 * through `/api/request-ticker`, and they used to keep two copies of the POST, the
 * error handling and the words. The copies had already drifted once — the Results one
 * threw the server's own message away and said nothing (audit 5A-110) — so both now
 * call this hook and show its notice with `RequestNotice`.
 *
 * ⚠️ A failure keeps the SERVER's message: the route tells "not a listed stock" (404),
 * "already covered" (409) and "could not check right now" (503 + Retry-After) apart,
 * and a reader can act on each differently (CLAUDE.md 11e).
 */

/** What each queue status is called, everywhere a request is shown. */
export const REQUEST_STATUS: Record<RequestStatus, { label: string; cls: string }> = {
  queued: { label: 'Requested', cls: 'req-pill--queued' },
  failed: { label: 'Retrying', cls: 'req-pill--queued' },
  fetched: { label: 'Available now', cls: 'req-pill--ok' },
  unsupported: { label: 'Not supported', cls: 'req-pill--bad' },
};

export const REQUEST_FAILED = 'Could not queue that ticker. Please try again.';

export interface RequestNoticeState {
  text: string;
  ok: boolean;
}

export function requestedText(symbol: string): string {
  return `${tickerToUrlParts(symbol).symbol} requested — it’ll be available after our next daily update (within ~24h).`;
}

export function useTickerRequest(onQueued?: (symbol: string) => void) {
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<RequestNoticeState | null>(null);

  const request = async (symbol: string): Promise<boolean> => {
    setPending((p) => new Set(p).add(symbol));
    setNotice(null);
    try {
      const res = await fetch('/api/request-ticker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol }),
      });
      if (res.ok) {
        track('request_ticker');
        setNotice({ text: requestedText(symbol), ok: true });
        onQueued?.(symbol);
        return true;
      }
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      setNotice({ text: json?.error ?? REQUEST_FAILED, ok: false });
      return false;
    } catch {
      setNotice({ text: REQUEST_FAILED, ok: false });
      return false;
    } finally {
      setPending((p) => {
        const n = new Set(p);
        n.delete(symbol);
        return n;
      });
    }
  };

  return { pending, notice, request, dismiss: () => setNotice(null) };
}
