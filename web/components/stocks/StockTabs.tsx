'use client';

import { emitStockTabShown } from '@/lib/chartSync';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Download, Loader2, Lock, MoreHorizontal, ShieldCheck } from 'lucide-react';

import { UpgradeDialog } from '@/components/UpgradeDialog';
import { warmReportExample } from '@/components/UpgradeExample';
import { MethodologyModal } from '@/components/stocks/MethodologyModal';
import { Dialog, DialogSheetContent, DialogSheetHeader } from '@/components/ui/dialog';
import { downloadInteractiveReport, prefetchReportBundle, prefetchReportData } from '@/lib/report-download';
import { STOCK_TABS, tabForHash, type StockTabHash } from '@/lib/stockSections';
import { INK } from '@/lib/ink';
import { track } from '@/lib/analytics';
import { useHydrated } from '@/lib/useHydrated';

/**
 * The Stock page's four tabs (simplify plan, Stage 5 — owner-approved 2026-12-11):
 * Thesis, Cycle, Fundamentals, Sentiment, under the name, price and key figures. One
 * tab's cards show at a time; the page used to be about ten screens of cards under five
 * sticky headings.
 *
 * ⚠️ **Every panel is in the page; the others are `hidden`, not missing.** The page is a
 * server page and each panel is rendered there, with today's Suspense boundaries, so
 * paid data still passes `stripPremium` before it reaches a client component (11b), a
 * reader without JavaScript still gets every card (`<noscript>` below lifts `hidden`),
 * and a test can read any panel's DOM. Charts in a hidden panel measure 0 wide and
 * resize when shown — each already resizes to its box.
 *
 * ⚠️ **One address per tab, and every old one still works.** A tab writes `#cycle`; on
 * arrival `#cycle` and the old `#sec-cycle` both open Cycle (`tabForHash`). The panels
 * keep the old ids, so the section-reached analytics fire when a tab is opened.
 *
 * Also here, because they are the page's own controls: Methodology and Download Report
 * (beside the tabs from 768px; behind ⋯ in the top bar on a phone), and, on a phone,
 * the ticker and price in the top bar once the reader scrolls past them.
 */
export function StockTabs({
  panels,
  market,
  ticker,
  horizonQuery,
  symbol,
  reportTitle,
  entitled = false,
  pinned,
}: {
  panels: Record<StockTabHash, ReactNode>;
  market: string;
  ticker: string;
  horizonQuery: string;
  symbol: string;
  reportTitle: string;
  /** The report is premium (F3 Step 10): without it, Download opens the lock pop-up. */
  entitled?: boolean;
  /** What the phone's top bar shows once the price has scrolled away. */
  pinned: { display: string; price: string | null; change: string | null; up: boolean };
}) {
  const [active, setActive] = useState<StockTabHash>('thesis');
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const topRef = useRef<HTMLDivElement>(null);

  // The address decides the tab on arrival and after Back / Forward.
  useEffect(() => {
    const sync = () => {
      const tab = tabForHash(window.location.hash);
      if (tab) setActive(tab);
      // An old link to the Scorecard opens Thesis AND goes to the card.
      if (window.location.hash === '#sec-scorecard') {
        requestAnimationFrame(() => document.getElementById('sec-scorecard')?.scrollIntoView());
      }
    };
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  const choose = useCallback((tab: StockTabHash, focus = false) => {
    setActive(tab);
    const url = `${window.location.pathname}${window.location.search}#${tab}`;
    window.history.replaceState(window.history.state, '', url);
    if (focus) tabRefs.current[tab]?.focus();
    // Scrolled past the tabs? Bring the new tab's top into view, as an app would:
    // otherwise the reader lands halfway down a page they have not seen.
    const top = topRef.current;
    if (top) {
      const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 58;
      const y = top.getBoundingClientRect().top;
      if (y < headerH) window.scrollTo({ top: window.scrollY + y - headerH });
    }
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    const i = STOCK_TABS.findIndex((t) => t.hash === active);
    const n = STOCK_TABS.length;
    const go = (j: number) => {
      e.preventDefault();
      choose(STOCK_TABS[(j + n) % n]!.hash, true);
    };
    if (e.key === 'ArrowRight') go(i + 1);
    else if (e.key === 'ArrowLeft') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(n - 1);
  }

  // Which tabs this visit has opened, for the section-reached analytics: one event
  // per tab per page view, sent when the tab is OPENED (FunnelTracker still counts the
  // Scorecard by scrolling, inside Thesis).
  // Tell the charts in the tab that has just opened to re-apply their range
  // (lib/chartSync.ts says why). After a frame, so the panel is laid out first.
  useEffect(() => {
    const id = requestAnimationFrame(() => emitStockTabShown());
    return () => cancelAnimationFrame(id);
  }, [active]);

  const sent = useRef(new Set<string>());
  useEffect(() => {
    if (sent.current.has(active)) return;
    sent.current.add(active);
    track('view_section', { section: active, ticker: symbol, market });
  }, [active, symbol, market]);

  const actions = useStockActions({ market, ticker, horizonQuery, symbol, reportTitle, entitled });

  return (
    <>
      {/* Where the tabs sit when not pinned: scrolled above this, a tab change returns here. */}
      <div ref={topRef} aria-hidden="true" />
      <div className="stock-tabs" data-stock-tabs>
        <div className="stock-tabs-row">
          <div role="tablist" aria-label="Stock sections" className="stock-tablist" onKeyDown={onKeyDown}>
            {STOCK_TABS.map((t) => {
              const on = t.hash === active;
              return (
                <button
                  key={t.hash}
                  ref={(el) => {
                    tabRefs.current[t.hash] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${t.hash}`}
                  aria-selected={on}
                  aria-controls={t.panelId}
                  tabIndex={on ? 0 : -1}
                  data-tab={t.hash}
                  className="stock-tab"
                  onClick={() => choose(t.hash)}
                >
                  <span className="stock-tab-dot" aria-hidden="true" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* From 768px: the page's two actions beside the tabs (tablet: "Report" and a
              Methodology icon; desktop: both in full). The live buttons, unchanged. */}
          <div className="stock-tabs-actions">
            <button
              type="button"
              onClick={() => actions.setMethodologyOpen(true)}
              aria-haspopup="dialog"
              className="stock-action-secondary"
              aria-label="Methodology"
              title="How this stock is scored"
            >
              <ShieldCheck className="h-[13px] w-[13px]" strokeWidth={1.8} aria-hidden="true" />
              <span className="stock-action-wide">Methodology</span>
            </button>
            {entitled ? (
              <button
                type="button"
                onClick={actions.download}
                onMouseEnter={actions.warm}
                onFocus={actions.warm}
                disabled={actions.downloading}
                aria-busy={actions.downloading}
                className="export-btn disabled:cursor-default disabled:opacity-70"
                title="Download a full interactive report for this stock"
              >
                {actions.downloading ? (
                  <Loader2 className="h-[13px] w-[13px] animate-spin" strokeWidth={1.8} aria-hidden="true" />
                ) : (
                  <Download className="h-[13px] w-[13px]" strokeWidth={1.8} aria-hidden="true" />
                )}
                {actions.downloading ? (
                  'Preparing…'
                ) : (
                  <>
                    <span className="stock-action-wide">Download Report</span>
                    <span className="stock-action-narrow">Report</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => actions.setUpgradeOpen(true)}
                onMouseEnter={actions.warm}
                className="stock-action-secondary"
                title="The downloadable report is included with a subscription"
              >
                <Lock className="h-[13px] w-[13px]" strokeWidth={1.8} aria-hidden="true" />
                <span className="stock-action-wide">Download Report</span>
                <span className="stock-action-narrow">Report</span>
              </button>
            )}
          </div>
        </div>
        {/* Under the row, so a phone (whose Download is behind ⋯) sees it too. */}
        {actions.error && (
          <p role="alert" className="stock-report-error">
            The report couldn&apos;t be prepared just now. Please try again in a moment.
          </p>
        )}
      </div>

      <div className="stock-tab-panels">
        {STOCK_TABS.map((t) => {
          const on = t.hash === active;
          return (
            <section
              key={t.hash}
              id={t.panelId}
              role="tabpanel"
              aria-labelledby={`tab-${t.hash}`}
              // ⚠️ NOT `hidden` (display: none). A chart measured inside a
              // display:none box is 0 wide: Recharts warned on every page, and the
              // price chart fitted its 1Y range to nothing and showed 45 years when
              // its tab was opened. A closed panel keeps its real width, out of
              // sight and out of reach: `visibility: hidden` takes it out of the
              // accessibility tree and the tab order, and `inert` stops clicks.
              data-active={on}
              aria-hidden={!on || undefined}
              inert={!on}
              data-tab-panel={t.hash}
              className="stock-tab-panel"
            >
              {/* The group's name for a screen reader's heading list: the tab names
                  it on screen (audit 5A-114). */}
              <h2 className="sr-only">{t.label}</h2>
              {panels[t.hash]}
            </section>
          );
        })}
      </div>
      {/* Without JavaScript no tab can be chosen, so every panel shows, one after another. */}
      <noscript>
        <style>
          {'.stock-tab-panel{position:static!important;visibility:visible!important;height:auto!important;overflow:visible!important}' +
            '.stock-tab-panel .fold-text{display:block!important;-webkit-line-clamp:none!important}' +
            '.stock-tab-panel [data-fold-list]>*{display:revert!important}.stock-tab-panel .fold-more{display:none!important}' +
            '.stock-tab-panel .km-group tr{display:table-row!important}.stock-tab-panel .km-group-btn{display:none!important}.stock-tab-panel .km-group-label{display:flex!important}'}
        </style>
      </noscript>

      <PhoneTopBar pinned={pinned} actions={actions} entitled={entitled} display={pinned.display} />

      <MethodologyModal open={actions.methodologyOpen} onOpenChange={actions.setMethodologyOpen} />
      <UpgradeDialog open={actions.upgradeOpen} onOpenChange={actions.setUpgradeOpen} feature="The downloadable report" />
    </>
  );
}

type StockActions = ReturnType<typeof useStockActions>;

/**
 * Methodology and Download Report — moved here unchanged from the sticky sub-nav the
 * page had before the tabs (its notes on WHY the bundle warms only when idle and only
 * for a reader who can download it are below).
 */
function useStockActions({
  market,
  ticker,
  horizonQuery,
  symbol,
  reportTitle,
  entitled,
}: {
  market: string;
  ticker: string;
  horizonQuery: string;
  symbol: string;
  reportTitle: string;
  entitled: boolean;
}) {
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(false);

  /**
   * Warm the static offline bundle (~1.3 MB, same for every stock) so a later Download
   * click only waits on this stock's data — ONLY for a reader who can download it, and
   * ONLY when the browser is idle (Lighthouse put this page at 58 when it ran on mount
   * for everyone, 2026-08-22). A free account warms the 31 KB example picture its lock
   * window shows instead (owner, 2026-12-05).
   */
  useEffect(() => {
    const warm = entitled ? prefetchReportBundle : warmReportExample;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(() => warm(), { timeout: 5_000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = setTimeout(warm, 2_000);
    return () => clearTimeout(t);
  }, [entitled]);

  const warm = useCallback(() => {
    if (!entitled) {
      warmReportExample();
      return;
    }
    prefetchReportBundle();
    prefetchReportData({ market, ticker, horizonQuery });
  }, [entitled, market, ticker, horizonQuery]);

  const download = useCallback(async () => {
    if (downloading) return;
    setDownloading(true);
    setError(false);
    try {
      await downloadInteractiveReport({ market, ticker, horizonQuery, symbol, title: reportTitle });
    } catch {
      setError(true);
    } finally {
      setDownloading(false);
    }
  }, [downloading, market, ticker, horizonQuery, symbol, reportTitle]);

  return {
    methodologyOpen,
    setMethodologyOpen,
    upgradeOpen,
    setUpgradeOpen,
    downloading,
    error,
    warm,
    download,
  };
}

/**
 * Below 768px: the ⋯ in the top bar (Download Report and Methodology, in a sheet), and
 * the ticker and price in the bar once they have scrolled out of view — both placed
 * into slots the shared header leaves for the page (`components/Header.tsx`).
 */
function PhoneTopBar({
  pinned,
  actions,
  entitled,
  display,
}: {
  pinned: { display: string; price: string | null; change: string | null; up: boolean };
  actions: StockActions;
  entitled: boolean;
  display: string;
}) {
  // The shared header's slots exist from the first browser render (the header is in
  // the layout, above this page); they are looked up only once hydrated.
  const hydrated = useHydrated();
  const slots = hydrated
    ? { title: document.getElementById('header-stock-slot'), actions: document.getElementById('header-page-actions') }
    : { title: null, actions: null };
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolledPast, setScrolledPast] = useState(false);

  // Watch the price block: once it has scrolled up under the top bar, the bar carries it.
  useEffect(() => {
    const el = document.querySelector('[data-stock-price]');
    if (!el) return undefined;
    const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 58;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        setScrolledPast(!entry.isIntersecting && entry.boundingClientRect.top < headerH);
      },
      { rootMargin: `-${headerH}px 0px 0px 0px` },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (scrolledPast) root.dataset.stockPinned = '';
    else delete root.dataset.stockPinned;
    return () => {
      delete root.dataset.stockPinned;
    };
  }, [scrolledPast]);

  return (
    <>
      {slots.title &&
        scrolledPast &&
        createPortal(
          <div className="stock-pinned" data-stock-pinned-title>
            <span className="stock-pinned-ticker">{pinned.display}</span>
            {pinned.price && <span className="stock-pinned-price">{pinned.price}</span>}
            {pinned.change && (
              <span className="stock-pinned-change" style={{ color: pinned.up ? INK.up : INK.down }}>
                {pinned.change}
              </span>
            )}
          </div>,
          slots.title,
        )}
      {slots.actions &&
        createPortal(
          <button
            type="button"
            className="stock-more-btn"
            aria-label="More: Download Report and Methodology"
            aria-haspopup="dialog"
            onClick={() => setMenuOpen(true)}
            data-stock-more
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>,
          slots.actions,
        )}
      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogSheetContent data-stock-more-sheet aria-describedby={undefined}>
          <DialogSheetHeader title={display} />
          <ul className="stock-more-list">
            <li>
              <button
                type="button"
                className="stock-more-row"
                onClick={() => {
                  setMenuOpen(false);
                  if (entitled) void actions.download();
                  else actions.setUpgradeOpen(true);
                }}
                onFocus={actions.warm}
              >
                <span className="stock-more-icon" aria-hidden="true">
                  <Download className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="stock-more-title">Download Report</span>
                  <span className="stock-more-sub">
                    {entitled ? 'Every section on one page, to keep' : 'Included with a subscription'}
                  </span>
                </span>
                {entitled ? (
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                )}
              </button>
            </li>
            <li>
              <button
                type="button"
                className="stock-more-row"
                onClick={() => {
                  setMenuOpen(false);
                  actions.setMethodologyOpen(true);
                }}
              >
                <span className="stock-more-icon" aria-hidden="true">
                  <ShieldCheck className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="stock-more-title">Methodology</span>
                  <span className="stock-more-sub">How the Major Cycle analysis works</span>
                </span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </DialogSheetContent>
      </Dialog>
      {/* The phone's report state — the wide bar's button says "Preparing…", the phone's
          is inside a closed sheet, so it is announced here. */}
      {actions.downloading && (
        <p role="status" className="sr-only">
          Preparing the report…
        </p>
      )}
    </>
  );
}
