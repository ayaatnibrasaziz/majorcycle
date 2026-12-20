'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Download, Loader2, Lock, MoreHorizontal, ShieldCheck } from 'lucide-react';

import { UpgradeDialog } from '@/components/UpgradeDialog';
import { warmReportExample } from '@/components/UpgradeExample';
import { MethodologyModal } from '@/components/stocks/MethodologyModal';
import { useHistorySettled } from '@/components/stocks/PriceHistory';
import { StockTabPanels } from '@/components/stocks/StockTabPanels';
import { Dialog, DialogSheetContent, DialogSheetHeader } from '@/components/ui/dialog';
import { downloadInteractiveReport, prefetchReportBundle, prefetchReportData } from '@/lib/report-download';
import type { StockTabHash } from '@/lib/stockSections';
import { INK } from '@/lib/ink';
import { track } from '@/lib/analytics';
import { useHydrated } from '@/lib/useHydrated';

/**
 * The Stock page's four tabs (simplify plan, Stage 5 — owner-approved 2026-12-11):
 * Thesis, Cycle, Fundamentals, Sentiment, under the name, price and key figures. One
 * tab's cards show at a time; the page used to be about ten screens of cards under five
 * sticky headings.
 *
 * The tabs and panels themselves are `StockTabPanels`, shared with the downloaded
 * report so the two look and behave alike; it explains why a closed panel stays in the
 * page at full width and how old `#sec-*` links still land. Every panel is rendered on
 * the server, with today's Suspense boundaries, so paid data still passes
 * `stripPremium` before it reaches a client component (11b).
 *
 * Only here, because they are the page's own controls: Methodology and Download Report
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
  // Which tabs this visit has opened, for the section-reached analytics: one event
  // per tab per page view, sent when the tab is OPENED (FunnelTracker still counts the
  // Scorecard by scrolling, inside Thesis).
  const sent = useRef(new Set<string>());
  const onTabChange = useCallback(
    (tab: StockTabHash) => {
      if (sent.current.has(tab)) return;
      sent.current.add(tab);
      track('view_section', { section: tab, ticker: symbol, market });
    },
    [symbol, market],
  );

  const actions = useStockActions({ market, ticker, horizonQuery, symbol, reportTitle, entitled });

  return (
    <>
      <StockTabPanels
        deferClosed
        panels={panels}
        onTabChange={onTabChange}
        // From 768px: the page's two actions beside the tabs (tablet: "Report" and a
        // Methodology icon; desktop: both in full). The live buttons, unchanged.
        actions={
          <>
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
          </>
        }
        // Under the row, so a phone (whose Download is behind ⋯) sees it too.
        below={
          actions.error && (
            <p role="alert" className="stock-report-error">
              The report couldn&apos;t be prepared just now. Please try again in a moment.
            </p>
          )
        }
      />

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
   *
   * ⚠️ And only once the full price history is in (2026-12-20). On a slow phone the 5 s idle
   * timeout fired while that history was still arriving, so the warm-up shared the connection
   * with the very data the charts and the tour were waiting for.
   */
  const historySettled = useHistorySettled();
  useEffect(() => {
    if (!historySettled) return;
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
  }, [entitled, historySettled]);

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
