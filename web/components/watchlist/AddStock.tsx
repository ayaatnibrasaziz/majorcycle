'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Plus, Search } from 'lucide-react';

import { RequestNotice } from '@/components/request/RequestNotice';
import { StockName } from '@/components/watchlist/parts';
import { track } from '@/lib/analytics';
import { matchesQuery, matchStrength } from '@/lib/stockSearch';
import { tickerToUrlParts } from '@/lib/ticker';
import type { ListingHit } from '@/lib/types';
import { adoptEarlyInput } from '@/lib/useHydrated';
import { REQUEST_STATUS, useTickerRequest } from '@/lib/useTickerRequest';
import type { PickStock } from '@/lib/watchlist/types';

const SHOWN = 8;
const PAUSE_MS = 300;

/** Every stock that can be added, fetched once per tab when the box is first touched. */
let stocks: PickStock[] | null = null;
let loading: Promise<PickStock[]> | null = null;
function loadStocks(): Promise<PickStock[]> {
  loading ??= fetch('/api/watchlist/stocks', { redirect: 'manual' })
    .then(async (res) => {
      if (!res.ok) throw new Error(String(res.status));
      stocks = ((await res.json()) as { stocks: PickStock[] }).stocks;
      return stocks;
    })
    .catch((err: unknown) => {
      loading = null;
      throw err;
    });
  return loading;
}

/**
 * "Add a stock": type a ticker or a name, press Add. A company we do not have yet can be
 * asked for in the same place, through the same request as the Stocks page.
 */
export function AddStock({
  has,
  onAdd,
  query,
  onQuery,
}: {
  has: ReadonlySet<string>;
  onAdd: (ticker: string, name: string | null) => void;
  query: string;
  onQuery: (q: string) => void;
}) {
  const [all, setAll] = useState<PickStock[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [wide, setWide] = useState(''); // the search the reader asked to widen
  const box = useRef<HTMLInputElement>(null);
  const q = query.trim();

  const warm = () => {
    if (all) return;
    loadStocks().then(
      (s) => {
        setFailed(false);
        setAll(s);
      },
      () => setFailed(true),
    );
  };
  useEffect(() => {
    if (q && !all && !failed) warm();
  });

  const found = useMemo(() => {
    if (!q || !all) return [];
    return all
      .filter((s) => matchesQuery({ ticker: s.t, name: s.n }, q))
      .map((s, i) => ({ s, i, rank: matchStrength(s.t, q) }))
      .sort((a, b) => b.rank - a.rank || a.i - b.i)
      .slice(0, SHOWN)
      .map((x) => x.s);
  }, [all, q]);

  /** The TICKER chosen, never the words typed (the same event as the other search boxes). */
  const pick = (ticker: string, name: string | null) => {
    track('search', { search_term: ticker, location: 'watchlist' });
    onAdd(ticker, name);
  };

  const beyond = q !== '' && all !== null && (found.length === 0 || wide === q);

  return (
    <div className="wl-add">
      <div className="wl-add-bar">
        <label className="stocks-search">
          <Search className="h-[15px] w-[15px] shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          <span className="sr-only">Add a stock</span>
          <input
            ref={(el) => {
              box.current = el;
              adoptEarlyInput(query, onQuery)(el);
            }}
            type="search"
            placeholder="Add a stock"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onFocus={warm}
            onPointerDown={warm}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.preventDefault();
                onQuery('');
              }
              const first = found[0];
              if (e.key === 'Enter' && first && !has.has(first.t)) pick(first.t, first.n);
            }}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
          />
        </label>
        {q && (
          <button
            type="button"
            className="wl-link wl-done"
            onClick={() => {
              onQuery('');
              box.current?.blur();
            }}
          >
            Done
          </button>
        )}
      </div>

      {q && (
        <div className="card wl-results" data-watch-results>
          <p className="sr-only" role="status">
            {all ? `${found.length} matching stock${found.length === 1 ? '' : 's'}` : ''}
          </p>
          {failed && !all ? (
            <div className="wl-plain" role="alert">
              <b>We couldn’t load the list of stocks</b>
              <p>This is a problem at our end.</p>
              <button
                type="button"
                className="tool-btn"
                onClick={() => {
                  setFailed(false);
                  warm();
                }}
              >
                Try again
              </button>
            </div>
          ) : !all ? (
            <p className="wl-plain wl-busy">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Searching…
            </p>
          ) : (
            found.length > 0 && (
              <ul>
                {found.map((s) => (
                  <PickRow key={s.t} ticker={s.t} name={s.n} has={has.has(s.t)} onAdd={pick} />
                ))}
              </ul>
            )
          )}
          {beyond && <Beyond key={q} q={q} skip={found} has={has} onAdd={pick} />}
          {all && found.length > 0 && wide !== q && (
            <p className="wl-more">
              Not the one you want?{' '}
              <button type="button" className="stocks-link" onClick={() => setWide(q)}>
                Search every listed stock
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function PickRow({
  ticker,
  name,
  has,
  onAdd,
}: {
  ticker: string;
  name: string | null;
  has: boolean;
  onAdd: (ticker: string, name: string | null) => void;
}) {
  const { market, symbol } = tickerToUrlParts(ticker);
  return (
    <li className="wl-pick">
      <StockName item={{ ticker, name: name ?? symbol, market }} />
      {has ? (
        <span className="wl-added">
          <Check className="h-3.5 w-3.5" aria-hidden="true" /> Added
        </span>
      ) : (
        <button type="button" className="tool-btn" onClick={() => onAdd(ticker, name)}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add<span className="sr-only"> {symbol}</span>
        </button>
      )}
    </li>
  );
}

/** Listed stocks outside our coverage: ask for one, or learn there is no such stock. */
function Beyond({
  q,
  skip,
  has,
  onAdd,
}: {
  q: string;
  skip: readonly PickStock[];
  has: ReadonlySet<string>;
  onAdd: (ticker: string, name: string | null) => void;
}) {
  const [hits, setHits] = useState<ListingHit[] | null>(null);
  const [failed, setFailed] = useState(false);
  const req = useTickerRequest((symbol) =>
    setHits((hs) => hs && hs.map((h) => (h.symbol === symbol ? { ...h, requestStatus: 'queued' } : h))),
  );
  useEffect(() => {
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/listings/search?q=${encodeURIComponent(q)}`, { signal: stop.signal });
        if (!res.ok) throw new Error(String(res.status));
        setHits(((await res.json()) as { results?: ListingHit[] }).results ?? []);
      } catch {
        if (!stop.signal.aborted) setFailed(true);
      }
    }, PAUSE_MS);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [q]);

  if (failed) {
    return (
      <div className="wl-plain" role="alert">
        <b>We couldn’t search every listed stock</b>
        <p>Please try again in a moment.</p>
      </div>
    );
  }
  if (!hits) {
    return (
      <p className="wl-plain wl-busy">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Searching every listed stock…
      </p>
    );
  }
  const rest = hits.filter((h) => !skip.some((s) => s.t === h.symbol));
  if (rest.length === 0) {
    return (
      <div className="wl-plain">
        <b>No {skip.length > 0 && 'other '}stock found for “{q}”</b>
        <p>Check the spelling, or try the company’s name.</p>
      </div>
    );
  }
  return (
    <>
      {req.notice && <RequestNotice notice={req.notice} onDismiss={req.dismiss} />}
      {rest.some((h) => !h.covered) && (
        <div className="wl-plain">
          <b>Not on MajorCycle yet</b>
          <p>Ask for it here. It is usually added within a day, and then you can follow it.</p>
        </div>
      )}
      <ul>
        {rest.map((h) =>
          h.covered ? (
            <PickRow key={h.symbol} ticker={h.symbol} name={h.name} has={has.has(h.symbol)} onAdd={onAdd} />
          ) : (
            <li key={h.symbol} className="wl-pick">
              <StockName item={{ ticker: h.symbol, name: h.name ?? h.symbol, market: h.market }} />
              {h.requestStatus ? (
                <span className={`req-pill ${REQUEST_STATUS[h.requestStatus].cls}`}>{REQUEST_STATUS[h.requestStatus].label}</span>
              ) : (
                <button type="button" className="tool-btn" disabled={req.pending.has(h.symbol)} onClick={() => void req.request(h.symbol)}>
                  {req.pending.has(h.symbol) && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  Request it<span className="sr-only"> ({tickerToUrlParts(h.symbol).symbol})</span>
                </button>
              )}
            </li>
          ),
        )}
      </ul>
    </>
  );
}
