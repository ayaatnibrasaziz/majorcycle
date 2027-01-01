'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, GripVertical, Plus, Star, X } from 'lucide-react';

import { AddStock } from '@/components/watchlist/AddStock';
import { Spark } from '@/components/watchlist/MoveCharts';
import { PastSkeleton, Sentence, WatchDetailPanel } from '@/components/watchlist/WatchDetailPanel';
import { DistanceTip, OftenTip } from '@/components/watchlist/WatchTips';
import { ModeSwitch, StockName } from '@/components/watchlist/parts';
import { track } from '@/lib/analytics';
import { tickerToUrlParts } from '@/lib/ticker';
import { adoptEarlyInput } from '@/lib/useHydrated';
import { useMinWidthNow } from '@/lib/useMinWidth';
import { applyChange, hold, isSaving, loadDetail, newest, nextId, rememberPrefs, save } from '@/lib/watchlist/store';
import {
  WATCHLIST_LIMIT, type WatchItem, type WatchlistChange, type WatchlistData, type WatchPrefs,
} from '@/lib/watchlist/types';
import { useRowGestures } from '@/lib/watchlist/useRowGestures';
import { fallen, risen, share } from '@/lib/watchlist/words';

/** From here the list and the open stock sit side by side. CSS literal: watchlist.css. */
const SIDE_BY_SIDE_PX = 1024;
const UNDO_MS = 7000;
const REFRESH_AFTER_MS = 30 * 60_000;
/** How often, and how many times, to ask again for figures still being worked out. */
const ASK_AGAIN_MS = 1200;
const ASK_AGAIN_MAX = 12;
const STARTERS = [
  { ticker: 'AAPL', name: 'Apple' },
  { ticker: 'NVDA', name: 'NVIDIA' },
  { ticker: 'TSLA', name: 'Tesla' },
];

/** `BHP.AX` ↔ `#BHP_AX`. A `#`, not a query: a query would stop our analytics loading. */
const toHash = (ticker: string) => `#${ticker.replace(/\./g, '_')}`;
const fromHash = () => window.location.hash.slice(1).replace(/_/g, '.');

/** What the list shows the moment Add is pressed; its figures follow from the server. */
const CURRENCY_OF = { us: 'USD', au: 'AUD', ca: 'CAD' } as const;
function newRow(ticker: string, name: string | null): WatchItem {
  const { market, symbol } = tickerToUrlParts(ticker);
  return { ticker, name: name ?? symbol, market, currency: CURRENCY_OF[market], active: true, stats: null, waiting: true };
}

/** Kept on the history entry, so Back is right after a visit to another page or a reload. */
interface OpenState {
  /** This entry was added on top of the list's own, so closing the stock goes Back. */
  wlOver?: boolean;
  /** Where the list was scrolled to. */
  wlY?: number;
}
const entry = () => (window.history.state ?? {}) as OpenState & Record<string, unknown>;

/** Rarest first; then anything with no figure, then companies that no longer trade. */
function rarest(items: readonly WatchItem[], mode: WatchPrefs['mode']): WatchItem[] {
  const key = (i: WatchItem) => {
    if (!i.active) return 3;
    const v = mode === 'falls' ? i.stats?.belowShare : i.stats?.rise?.share;
    return v ?? 2;
  };
  return [...items].sort((a, b) => key(a) - key(b));
}

interface Toast {
  id: number;
  text: string;
  undo?: () => void;
}

export function Watchlist({ data, prefs }: { data: WatchlistData; prefs: WatchPrefs }) {
  const router = useRouter();
  const [items, setItems] = useState<WatchItem[]>(() => newest(data).items);
  const [mode, setMode] = useState(prefs.mode);
  const [sort, setSort] = useState(prefs.sort);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState<ReadonlySet<string>>(new Set());
  const [toast, setToast] = useState<Toast | null>(null);
  const [said, setSaid] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [swiped, setSwiped] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const wide = useMinWidthNow(SIDE_BY_SIDE_PX);

  const [list, setList] = useState<HTMLUListElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  /** What the server has confirmed: where the list returns if a save fails. */
  const saved = useRef(items);
  const live = useRef(items);
  /** Adds on their way to the server, so a different change failing cannot drop them. */
  const pending = useRef(new Map<string, WatchItem>());
  const listScroll = useRef(0);
  const loadedAt = useRef(0);

  const show = useCallback((next: WatchItem[]) => {
    live.current = next;
    setItems(next);
    hold(next, 0);
  }, []);

  // A newer copy from the server (coming back after a while, or "Try again").
  const fail = useCallback((text: string) => setToast({ id: nextId(), text }), []);
  const [seen, setSeen] = useState(data);
  if (seen !== data) {
    setSeen(data);
    setItems(newest(data).items);
  }
  useEffect(() => {
    live.current = items;
    if (!isSaving()) saved.current = items;
  }, [items]);
  useEffect(() => {
    hold(newest(data).items, data.at);
    loadedAt.current = Date.now();
    const back = () => {
      if (document.visibilityState === 'visible' && Date.now() - loadedAt.current > REFRESH_AFTER_MS && !isSaving()) {
        loadedAt.current = Date.now();
        router.refresh();
      }
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [data, router]);

  const asked = useRef(0);
  // Not the ones still being added: their own answer brings the figures.
  const waiting = items.filter((i) => i.waiting && !adding.has(i.ticker)).length;
  const fewest = useRef(Infinity);
  useEffect(() => {
    // Each time fewer are left, the count of tries starts again: a long list takes longer.
    if (waiting < fewest.current) asked.current = 0;
    fewest.current = waiting || Infinity;
    if (!waiting || asked.current >= ASK_AGAIN_MAX) return;
    const t = setTimeout(() => {
      asked.current += 1;
      if (asked.current < ASK_AGAIN_MAX) router.refresh();
      else fail('We couldn’t get the prices of every stock. Please try again in a few minutes.');
    }, ASK_AGAIN_MS);
    return () => clearTimeout(t);
  }, [waiting, data, items, router, fail]);

  const rows = useMemo(() => (sort === 'rare' ? rarest(items, mode) : items), [items, mode, sort]);
  const has = useMemo(() => new Set(items.map((i) => i.ticker)), [items]);
  const openItem = rows.find((i) => i.ticker === open) ?? null;
  const shown = openItem ?? (wide ? (rows[0] ?? null) : null);

  const changeMode = (m: WatchPrefs['mode']) => {
    setMode(m);
    rememberPrefs({ mode: m, sort });
  };
  const changeSort = (s: WatchPrefs['sort']) => {
    setSort(s);
    rememberPrefs({ mode, sort: s });
  };

  /* ── Saving. The screen changes at once; a failed save puts it back and says so. ── */

  const commit = useCallback(
    async (change: WatchlistChange, item?: WatchItem | null) => {
      if (change.op === 'add' && item) pending.current.set(change.ticker, item);
      if (change.op === 'remove') pending.current.delete(change.ticker);
      show(applyChange(live.current, change, item));
      const res = await save(change);
      const mine = change.op === 'add' && pending.current.get(change.ticker) === item;
      if (mine) pending.current.delete(change.ticker);
      if (!res.ok) {
        show([...saved.current, ...[...pending.current.values()].filter((p) => !saved.current.some((i) => i.ticker === p.ticker))]);
        // In place of "removed · Undo", which is not true of a change that did not happen.
        fail('We couldn’t save that change. Please check your connection and try again.');
        return null;
      }
      if (change.op === 'add' && !res.item) {
        // The server would not take it: full, or a stock we do not have.
        if (mine) show(live.current.filter((i) => i.ticker !== change.ticker));
      } else {
        saved.current = applyChange(saved.current, change, res.item ?? item);
        // Only while it is still on screen: the reader may have taken it off again already.
        if (change.op === 'add' && live.current.some((i) => i.ticker === change.ticker)) {
          show(applyChange(live.current, change, res.item));
        }
      }
      hold(live.current, res.at);
      return res;
    },
    [show, fail],
  );

  const add = async (ticker: string, name: string | null, source: 'search' | 'quick_add') => {
    if (has.has(ticker) || live.current.some((i) => i.ticker === ticker)) return;
    const symbol = tickerToUrlParts(ticker).symbol;
    const full = `Your watchlist is full. It holds ${WATCHLIST_LIMIT} stocks. Remove one to add another.`;
    if (WATCHLIST_LIMIT !== null && items.length >= WATCHLIST_LIMIT) return fail(full);
    // ⚡ On the list at once; the save and the figures follow (owner, 2027-01-02: "very slow").
    setSaid(`${symbol} added`);
    setFresh(ticker);
    setAdding((s) => new Set(s).add(ticker));
    const res = await commit({ op: 'add', ticker }, newRow(ticker, name));
    setAdding((s) => {
      const n = new Set(s);
      n.delete(ticker);
      return n;
    });
    if (!res) return;
    if (res.result === 'full') fail(full);
    else if (!res.item) fail(`We couldn’t add ${symbol}. Please try again tomorrow.`);
    else track('watchlist_add', { ticker, source });
  };

  const remove = (ticker: string) => {
    const at = live.current.findIndex((i) => i.ticker === ticker);
    const item = live.current[at];
    if (!item) return;
    const before = live.current[at + 1]?.ticker ?? null;
    if (open === ticker) close();
    setSwiped(null);
    void commit({ op: 'remove', ticker });
    track('watchlist_remove', { ticker });
    setToast({
      id: nextId(),
      text: `${tickerToUrlParts(ticker).symbol} removed`,
      undo: () => void commit({ op: 'add', ticker, before }, item),
    });
  };

  const move = (from: number, to: number) => {
    const moved = rows[from];
    if (!moved || to < 0 || to >= rows.length || from === to) return;
    const next = rows.filter((_, i) => i !== from);
    next.splice(to, 0, moved);
    const old = live.current.map((i) => i.ticker);
    const wasRare = sort === 'rare';
    setSort('mine');
    rememberPrefs({ mode, sort: 'mine' });
    void commit({ op: 'order', tickers: next.map((i) => i.ticker) }).then((ok) => {
      if (ok || !wasRare) return;
      setSort('rare');
      rememberPrefs({ mode, sort: 'rare' });
    });
    setSaid(`${tickerToUrlParts(moved.ticker).symbol} moved to place ${to + 1} of ${rows.length}`);
    if (wasRare) {
      // Dragging in "Rarest first" replaces the reader's own order, so it can be undone.
      setToast({
        id: nextId(),
        text: 'Now in your own order',
        undo: () => {
          setSort('rare');
          rememberPrefs({ mode, sort: 'rare' });
          void commit({ op: 'order', tickers: old });
        },
      });
    }
  };

  useRowGestures({ list, onMove: move, onSwipe: setSwiped });

  useEffect(() => {
    if (!toast?.undo) return; // a problem stays until the reader has seen it
    const t = setTimeout(() => setToast(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => setFresh(null), 1600);
    return () => clearTimeout(t);
  }, [fresh]);

  /* ── The open stock lives in the address, so Back closes it, as in an app. ───────── */

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the header slot only exists once mounted
    setSlot(document.getElementById('header-back-slot'));
    const read = () => {
      const t = fromHash();
      setOpen(t && live.current.some((i) => i.ticker === t) ? t : null);
    };
    // Pressing the Watchlist tab while a stock is open goes back to the list, as in any app.
    const tab = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href="/watchlist"]');
      if (!a || !window.location.hash || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      closeNow.current();
    };
    document.addEventListener('click', tab, { capture: true });
    read();
    window.addEventListener('popstate', read);
    window.addEventListener('hashchange', read);
    return () => {
      document.removeEventListener('click', tab, { capture: true });
      window.removeEventListener('popstate', read);
      window.removeEventListener('hashchange', read);
    };
  }, []);

  const openStock = (ticker: string) => {
    if (swiped) return setSwiped(null);
    if (ticker === shown?.ticker && open) return;
    track('watchlist_open', { ticker });
    const url = window.location.pathname + toHash(ticker);
    // Beside the list, going from stock to stock must not fill the Back button.
    if (wide || open) window.history.replaceState(window.history.state, '', url);
    else {
      listScroll.current = window.scrollY;
      window.history.pushState({ ...entry(), wlOver: true, wlY: window.scrollY }, '', url);
    }
    setOpen(ticker);
  };

  const close = () => {
    if (window.location.hash && entry().wlOver) {
      listScroll.current = entry().wlY ?? 0;
      window.history.back();
    } else if (window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
    setOpen(null);
  };
  const closeNow = useRef(close);
  useEffect(() => {
    closeNow.current = close;
  });

  // On a phone or tablet the open stock is a screen of its own: it starts at its top, and
  // going back returns to the same place in the list.
  const wasOpen = useRef<string | null>(null);
  useLayoutEffect(() => {
    const last = wasOpen.current;
    wasOpen.current = openItem?.ticker ?? null;
    if (wide !== false || last === wasOpen.current) return;
    if (openItem) {
      window.scrollTo(0, 0);
      rootRef.current?.querySelector<HTMLElement>('.wl-side')?.focus({ preventScroll: true });
    } else if (last) {
      const y = listScroll.current;
      window.scrollTo(0, y);
      // The browser restores its own idea of the place after a Back; ours is the later word.
      requestAnimationFrame(() => window.scrollTo(0, y));
      rootRef.current?.querySelector<HTMLElement>(`[data-row="${last}"] a`)?.focus({ preventScroll: true });
    }
  }, [openItem, wide]);

  // Fetch what is likely to be opened next, once the page is idle.
  const ahead = rows.slice(0, 8).map((i) => i.ticker).join();
  useEffect(() => {
    const saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saver) return;
    let stop = false;
    const t = setTimeout(() => {
      const next = ahead.split(',');
      const lane = async () => {
        for (let ticker = next.shift(); ticker && !stop; ticker = next.shift()) {
          const item = live.current.find((i) => i.ticker === ticker);
          if (item?.stats && item.active) await loadDetail(item).catch(() => undefined);
        }
      };
      for (let i = 0; i < 3; i++) void lane();
    }, 400);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [ahead]);

  const falls = mode === 'falls';
  const empty = items.length === 0;

  return (
    <div ref={rootRef} className={`wl${openItem ? ' wl--open' : ''}`} data-watchlist>
      {slot &&
        openItem &&
        createPortal(
          <button type="button" className="header-back wl-back" data-watch-back onClick={close}>
            <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" /> Watchlist
          </button>,
          slot,
        )}
      <p className="sr-only" role="status">
        {said}
      </p>

      <div className="wl-main">
        <AddStock has={has} onAdd={(t, name) => void add(t, name, 'search')} query={query} onQuery={setQuery} />

        {query.trim() ? null : empty ? (
          <section className="card wl-empty" data-watch-empty>
            <Star className="h-[30px] w-[30px]" strokeWidth={1.6} aria-hidden="true" />
            <h2>Follow the stocks you care about</h2>
            <p>See how far each one has fallen, how often that happens, and how long it took to get back before.</p>
            <div>
              {STARTERS.map((s) => (
                <button key={s.ticker} type="button" className="tool-btn" onClick={() => void add(s.ticker, s.name, 'quick_add')}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> {s.name}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <>
            <div className="wl-bar">
              <ModeSwitch mode={mode} onMode={changeMode} />
              <select
                className="browse-select wl-sort"
                aria-label="Sort"
                ref={adoptEarlyInput(sort, (v) => changeSort(v === 'mine' ? 'mine' : 'rare'))}
                value={sort}
                onChange={(e) => changeSort(e.target.value === 'mine' ? 'mine' : 'rare')}
              >
                <option value="rare">Rarest first</option>
                <option value="mine">My order</option>
              </select>
            </div>
            <section className="card wl-list" aria-label="Your watchlist">
              <div className="wl-grid wl-head">
                <span>Stock</span>
                <span className="wl-spark-col" />
                <span className="wl-num">
                  {falls ? 'Below high' : 'Up from low'}
                  <DistanceTip falls={falls} />
                </span>
                <span className="wl-num">
                  How often
                  <OftenTip falls={falls} />
                </span>
              </div>
              <ul ref={setList}>
                {rows.map((item, i) => (
                  <Row
                    key={item.ticker}
                    item={item}
                    mode={mode}
                    now={data.at}
                    place={i}
                    last={i === rows.length - 1}
                    current={wide ? item.ticker === shown?.ticker : false}
                    swiped={item.ticker === swiped}
                    fresh={item.ticker === fresh}
                    onOpen={openStock}
                    onRemove={remove}
                    onMove={(by) => move(i, i + by)}
                  />
                ))}
              </ul>
            </section>
            <p className="wl-foot">
              <span className="wl-foot-touch">{rows.length > 1 && 'Hold a stock to move it. '}Swipe left to remove it.</span>
              <span className="wl-foot-mouse">{rows.length > 1 && 'Drag a stock to move it. '}Point at it and press × to remove it.</span>
              <span className="wl-foot-keys">Alt + ↑ or ↓ moves it. Delete removes it.</span>
            </p>
          </>
        )}
      </div>

      {!empty && (
        <div className="wl-side" tabIndex={-1}>
          {shown ? (
            <WatchDetailPanel
              key={shown.ticker}
              item={shown}
              mode={mode}
              onMode={changeMode}
              onRemove={() => remove(shown.ticker)}
              now={data.at}
            />
          ) : (
            wide === null && (
              <div className="card wl-detail-card">
                <PastSkeleton />
              </div>
            )
          )}
        </div>
      )}

      {toast && (
        <div key={toast.id} className="wl-toast" role={toast.undo ? 'status' : 'alert'} data-watch-toast>
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => {
              setToast(null);
              toast.undo?.();
            }}
          >
            {toast.undo ? 'Undo' : 'OK'}
          </button>
        </div>
      )}
    </div>
  );
}

function Row({
  item,
  mode,
  now,
  place,
  last,
  current,
  swiped,
  fresh,
  onOpen,
  onRemove,
  onMove,
}: {
  item: WatchItem;
  mode: WatchPrefs['mode'];
  now: number;
  place: number;
  last: boolean;
  current: boolean;
  swiped: boolean;
  fresh: boolean;
  onOpen: (t: string) => void;
  onRemove: (t: string) => void;
  onMove: (by: 1 | -1) => void;
}) {
  const s = item.stats;
  const falls = mode === 'falls';
  const figures = item.active && s;
  const symbol = tickerToUrlParts(item.ticker).symbol;
  const warm = () => {
    if (figures) void loadDetail(item).catch(() => undefined);
  };
  return (
    <li
      data-row={item.ticker}
      data-swiped={swiped ? '' : undefined}
      className={`wl-row${current ? ' wl-row--current' : ''}${fresh ? ' wl-row--fresh' : ''}`}
    >
      {/* Behind the row: a left swipe uncovers it. Off the Tab order; Delete does the same. */}
      <button type="button" className="wl-swipe" tabIndex={-1} aria-hidden={!swiped} onClick={() => onRemove(item.ticker)}>
        Remove
      </button>
      <div data-card className="wl-card">
        <a
          href={toHash(item.ticker)}
          draggable={false}
          className="wl-open"
          aria-current={current ? 'true' : undefined}
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Delete"
          onPointerDown={warm}
          onPointerEnter={warm}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onOpen(item.ticker);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Delete') {
              e.preventDefault();
              const next = e.currentTarget.closest('li');
              const near = (next?.nextElementSibling ?? next?.previousElementSibling)?.querySelector<HTMLElement>('a');
              onRemove(item.ticker);
              near?.focus();
            }
            if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
              e.preventDefault();
              const up = e.key === 'ArrowUp';
              if (up ? place === 0 : last) return;
              const link = e.currentTarget;
              onMove(up ? -1 : 1);
              requestAnimationFrame(() => link.focus());
            }
          }}
        >
          <span className={figures ? 'wl-grid' : 'wl-grid wl-grid--plain'}>
            <StockName item={item} />
            {figures && (
              <>
                <span className="wl-spark-col">
                  <Spark values={s.spark} />
                </span>
                <span className={`wl-num wl-big ${falls ? 'wl-down' : 'wl-up'}`}>
                  {falls ? fallen(s.below) : s.rise ? risen(s.rise.up) : '—'}
                </span>
                <span className="wl-num wl-big">
                  {falls ? share(s.belowShare) : s.rise ? share(s.rise.share) : '—'}
                  <small>of days</small>
                </span>
              </>
            )}
          </span>
          <span className="wl-sentence">
            <Sentence item={item} mode={mode} now={now} />
          </span>
        </a>
        <GripVertical className="wl-grip" aria-hidden="true" />
        <button type="button" className="wl-x" tabIndex={-1} aria-label={`Remove ${symbol}`} onClick={() => onRemove(item.ticker)}>
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
        {/* For a screen reader on a touch screen, which can neither drag nor press Alt. */}
        {place > 0 && (
          <button type="button" className="sr-only" tabIndex={-1} onClick={() => onMove(-1)}>
            Move {symbol} up
          </button>
        )}
        {!last && (
          <button type="button" className="sr-only" tabIndex={-1} onClick={() => onMove(1)}>
            Move {symbol} down
          </button>
        )}
      </div>
    </li>
  );
}
