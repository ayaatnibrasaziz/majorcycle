'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { emitStockTabShown } from '@/lib/chartSync';
import { STOCK_TABS, tabForHash, type StockTabHash } from '@/lib/stockSections';

/**
 * The four tabs and their panels — Thesis, Cycle, Fundamentals, Sentiment — shared by
 * the live Stock page (`StockTabs`, which adds its own actions and phone top bar) and
 * the downloaded report (`ReportDocument`), so the file a reader keeps looks and
 * behaves like the page they downloaded it from (owner, 12 Dec 2026).
 *
 * ⚠️ It must stay free of anything the offline report cannot carry: no Next router,
 * no server code, no analytics (CLAUDE.md 11d, audit 5A-138). Page-only behaviour
 * comes in through `actions` and `onTabChange`.
 *
 * ⚠️ **Every panel is in the document; the closed ones are out of sight, not missing.**
 * NOT `hidden` (display: none): a chart measured inside a display:none box is 0 wide —
 * Recharts warned on every page, and the price chart fitted its 1Y range to nothing and
 * showed 45 years when its tab opened. A closed panel keeps its real width; `visibility:
 * hidden` takes it out of the accessibility tree and the tab order, and `inert` stops
 * clicks. Without JavaScript (and when printed) every panel shows, one after another.
 *
 * ⚠️ **One address per tab, and every old one still works.** A tab writes `#cycle`; on
 * arrival `#cycle` and the old `#sec-cycle` both open Cycle (`tabForHash`).
 */
export function StockTabPanels({
  panels,
  actions,
  below,
  onTabChange,
}: {
  panels: Record<StockTabHash, ReactNode>;
  /** Beside the tabs from 768px (the page's Methodology and Download Report). */
  actions?: ReactNode;
  /** Under the tab row — the page's report error. */
  below?: ReactNode;
  onTabChange?: (tab: StockTabHash) => void;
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
    try {
      window.history.replaceState(window.history.state, '', url);
    } catch {
      // A browser that refuses to rewrite a file:// address still switches the tab.
    }
    if (focus) tabRefs.current[tab]?.focus();
    // Scrolled past the tabs? Bring the new tab's top into view, as an app would:
    // otherwise the reader lands halfway down a page they have not seen. The report
    // has no header, so its --header-h is 0 (a real 0, not "missing").
    const top = topRef.current;
    if (top) {
      const raw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h'));
      const headerH = Number.isNaN(raw) ? 58 : raw;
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

  // Tell the charts in the tab that has just opened to re-apply their range
  // (lib/chartSync.ts says why). After a frame, so the panel is laid out first.
  useEffect(() => {
    const id = requestAnimationFrame(() => emitStockTabShown());
    return () => cancelAnimationFrame(id);
  }, [active]);

  useEffect(() => {
    onTabChange?.(active);
  }, [active, onTabChange]);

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
          {actions && <div className="stock-tabs-actions">{actions}</div>}
        </div>
        {below}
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
    </>
  );
}
