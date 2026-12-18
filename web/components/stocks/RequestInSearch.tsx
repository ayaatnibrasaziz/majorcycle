'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Clock, Loader2 } from 'lucide-react';

import { RequestNotice } from '@/components/request/RequestNotice';
import { marketLabel, tickerToPath, tickerToUrlParts } from '@/lib/ticker';
import type { ListingHit, TickerRequest } from '@/lib/types';
import { REQUEST_STATUS, useTickerRequest } from '@/lib/useTickerRequest';

/**
 * Request a Ticker, inside the Stocks search (simplify plan, Stage 6 — owner-approved).
 * Shown when a search finds nothing we cover: the same listings search the old
 * `/request` page ran (every US, Australian and Canadian listing), each match with its
 * Request button or its queue status, and under it everyone's recent requests (the
 * queue is shared, so a ticker someone else asked for already reads "Requested").
 *
 * Everything the old page did is kept: the debounced search, a covered listing linking
 * to its page, the four queue statuses, the server's own refusal text, and a live
 * region announcing the result for a screen reader. `/request` now redirects here.
 */

const DEBOUNCE_MS = 180;
/** Recent requests shown before "Show all": enough to see the queue moving. */
const RECENT_SHOWN = 6;

export function RequestInSearch({ query }: { query: string }) {
  const q = query.trim();
  const [hits, setHits] = useState<ListingHit[]>([]);
  const [searchedFor, setSearchedFor] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [recent, setRecent] = useState<TickerRequest[] | null>(null);
  const [allRecent, setAllRecent] = useState(false);

  // Refreshed after a request, so the new one appears in the list.
  const loadRecent = async () => {
    try {
      const res = await fetch('/api/request-ticker');
      if (!res.ok) return;
      const json = (await res.json()) as { requests?: TickerRequest[] };
      setRecent(json.requests ?? []);
    } catch {
      // non-fatal: the list keeps what it had
    }
  };

  const req = useTickerRequest((symbol) => {
    setHits((hs) => hs.map((h) => (h.symbol === symbol ? { ...h, requestStatus: 'queued' } : h)));
    void loadRecent();
  });

  // Everyone's recent requests, read once when the card first appears (not on every
  // Stocks visit: most visits never reach an empty search).
  useEffect(() => {
    const ctrl = new AbortController();
    void (async () => {
      let list: TickerRequest[] = [];
      try {
        const res = await fetch('/api/request-ticker', { signal: ctrl.signal });
        if (res.ok) list = ((await res.json()) as { requests?: TickerRequest[] }).requests ?? [];
      } catch {
        if (ctrl.signal.aborted) return;
      }
      // An unreadable list shows as empty rather than "Loading…" forever.
      setRecent(list);
    })();
    return () => ctrl.abort();
  }, []);

  // Debounced listings search. setState only after the await, never in the effect body.
  useEffect(() => {
    if (!q) return undefined;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/listings/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (!res.ok) {
          const json = (await res.json().catch(() => null)) as { error?: string } | null;
          setSearchError(json?.error ?? 'Could not check coverage right now. Please try again.');
          setHits([]);
        } else {
          const json = (await res.json()) as { results?: ListingHit[] };
          setSearchError(null);
          setHits(json.results ?? []);
        }
        setSearchedFor(q);
      } catch {
        // aborted (a newer search replaced it) — or offline, said below
        if (!ctrl.signal.aborted) {
          setSearchError('Could not check coverage right now. Please try again.');
          setSearchedFor(q);
        }
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  const searching = searchedFor !== q;
  const uncovered = hits.filter((h) => !h.covered);
  // Covered listings reach here only when the Stocks filters (market, sector,
  // industry) hid them; the title says so rather than calling them "not covered".
  // And a search that found no listing at all offers nothing to request, so it does not
  // say "Request it" over an empty card.
  const title =
    hits.length > 0 && uncovered.length === 0
      ? 'In our coverage'
      : hits.length === 0 && !searching && !searchError
        ? 'Not found'
        : 'Not covered yet';

  return (
    <div className="stocks-request" data-request-in-search>
      {req.notice && <RequestNotice notice={req.notice} onDismiss={req.dismiss} />}

      {/* The visible list updates as the reader types; this says the same thing aloud. */}
      <p className="sr-only" role="status" aria-live="polite">
        {searching
          ? 'Searching all listed stocks…'
          : searchError
            ? searchError
            : hits.length === 0
              ? 'No matching US, Australian, or Canadian stock.'
              : `${hits.length} matching listed stock${hits.length === 1 ? '' : 's'}.`}
      </p>

      <section className="card" aria-labelledby="stocks-request-title">
        <div className="card-header">
          <h2 id="stocks-request-title" className="card-title">
            {title}
          </h2>
        </div>
        <div className="card-body">
          {hits.length === 0 ? null : title === 'Not covered yet' ? (
            <p className="stocks-request-lead">
              Request it — it’s added in our next daily update (within ~24&nbsp;hours).
            </p>
          ) : (
            <p className="stocks-request-lead">
              We cover {hits.length === 1 ? 'this stock' : 'these stocks'}; the market or sector
              filter is hiding {hits.length === 1 ? 'it' : 'them'}.
            </p>
          )}
          {searching && hits.length === 0 ? (
            <p className="stocks-request-empty">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Searching all listed stocks…
            </p>
          ) : searchError ? (
            <p className="stocks-request-empty" role="alert">
              {searchError}
            </p>
          ) : hits.length === 0 ? (
            <p className="stocks-request-empty">
              No matching US, Australian, or Canadian stock. Check the spelling, or try its ticker.
            </p>
          ) : (
            <ul className="stocks-request-list">
              {hits.map((h) => (
                <li key={h.symbol} className="stocks-request-row">
                  <span className="min-w-0 flex-1">
                    <span className="stocks-request-id">
                      <span className="req-sym">{tickerToUrlParts(h.symbol).symbol}</span>
                      <span className="stocks-request-mkt">{marketLabel(h.market)}</span>
                    </span>
                    <span className="stocks-request-name">{h.name ?? '—'}</span>
                  </span>
                  {h.covered ? (
                    <Link href={tickerToPath(h.symbol)} prefetch={false} className="req-pill req-pill--ok">
                      <Check className="h-3 w-3" aria-hidden="true" /> Covered
                    </Link>
                  ) : h.requestStatus ? (
                    <span className={`req-pill ${REQUEST_STATUS[h.requestStatus].cls}`}>
                      <Clock className="h-3 w-3" aria-hidden="true" /> {REQUEST_STATUS[h.requestStatus].label}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn-run stocks-request-btn"
                      disabled={req.pending.has(h.symbol)}
                      onClick={() => void req.request(h.symbol)}
                    >
                      {req.pending.has(h.symbol) && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      )}
                      Request
                      <span className="sr-only"> {tickerToUrlParts(h.symbol).symbol}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="card" aria-labelledby="stocks-recent-title">
        <div className="card-header">
          <h2 id="stocks-recent-title" className="card-title">
            Recent requests
          </h2>
        </div>
        {recent === null ? (
          <p className="card-body stocks-request-empty">Loading…</p>
        ) : recent.length === 0 ? (
          <p className="card-body stocks-request-empty">No tickers requested yet.</p>
        ) : (
          <ul className="stocks-request-list stocks-request-list--recent">
            {(allRecent ? recent : recent.slice(0, RECENT_SHOWN)).map((r) => {
              const meta = REQUEST_STATUS[r.status];
              return (
                <li key={r.symbol} className="stocks-request-row">
                  <span className="stocks-request-id">
                    <span className="req-sym">{tickerToUrlParts(r.symbol).symbol}</span>
                    <span className="stocks-request-mkt">{marketLabel(r.market)}</span>
                  </span>
                  {r.status === 'fetched' ? (
                    <Link href={tickerToPath(r.symbol)} prefetch={false} className={`req-pill ${meta.cls}`}>
                      <Check className="h-3 w-3" aria-hidden="true" /> {meta.label}
                    </Link>
                  ) : (
                    <span className={`req-pill ${meta.cls}`} title={r.lastError ?? undefined}>
                      {meta.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {recent && recent.length > RECENT_SHOWN && (
          <div className="stocks-request-more">
            <button type="button" className="stocks-link" onClick={() => setAllRecent((v) => !v)} aria-expanded={allRecent}>
              {allRecent ? 'Show fewer' : `Show all ${recent.length}`}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
