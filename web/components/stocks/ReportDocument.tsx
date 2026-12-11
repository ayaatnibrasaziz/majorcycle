'use client';

import { useRef } from 'react';

import { AnalystTargetTrack } from '@/components/stocks/AnalystTargetTrack';
import { BalanceSheet } from '@/components/stocks/BalanceSheet';
import { CompanyOverview } from '@/components/stocks/CompanyOverview';
import { DelistedNotice } from '@/components/stocks/DelistedNotice';
import { DividendHistory } from '@/components/stocks/DividendHistory';
import { DrawdownOverlay } from '@/components/stocks/DrawdownOverlay';
import { EarningsHistory } from '@/components/stocks/EarningsHistory';
import { KpiStrip } from '@/components/stocks/KpiStrip';
import { MetricsTable } from '@/components/stocks/MetricsTable';
import { NewsFeed } from '@/components/stocks/NewsFeed';
import { OwnershipStructure } from '@/components/stocks/OwnershipStructure';
import { PriceChart } from '@/components/stocks/PriceChart';
import { QuarterlyFinancials } from '@/components/stocks/QuarterlyFinancials';
import { RelativePerformance } from '@/components/stocks/RelativePerformance';
import { ShortInterest } from '@/components/stocks/ShortInterest';
import { ThesisInsights } from '@/components/stocks/ThesisInsights';
import { SmartMoneyActivity } from '@/components/stocks/SmartMoneyActivity';
import { SnowflakeRadar } from '@/components/stocks/SnowflakeRadar';
import { BadgeRow, StockHeader } from '@/components/stocks/StockHeader';
import { TechnicalLevels } from '@/components/stocks/TechnicalLevels';
import { ValuationHistory } from '@/components/stocks/ValuationHistory';
import { VerdictCard } from '@/components/stocks/VerdictCard';
import {
  peHistoryUnavailableReason,
  reportingCurrencyNote,
  statementCurrency,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import { useScrollSpy } from '@/lib/useScrollSpy';
// ⚠️ The report keeps its own nav COMPONENT — deliberately, so the report↔page drift
// guard ignores it — but it no longer keeps its own COPY of the labels. Those were
// identical to the old sub-nav's and unlinked (11c). A constant is not a component, and
// `check-report-sections.mjs` only scans imports from '@/components/stocks/*'.
import {
  STOCK_SECTIONS as NAV,
  STOCK_SECTION_IDS as NAV_IDS,
  sectionHeading,
} from '@/lib/stockSections';
import type { ReportData } from '@/lib/report-types';

/** Wrap each section card so a card never splits across a page break. */
function ReportSection({ children }: { children: React.ReactNode }) {
  return <div className="report-section">{children}</div>;
}

// The five nav groups — same ids/order/labels as the live Stock Detail subnav,
// so the report's nav behaves like the page's.

/**
 * Sticky section-nav for the report. Uses the same deterministic scroll-spy as
 * the live Stock Detail's old sub-nav (useScrollSpy), with the active line tracking this
 * nav's own bottom so it adapts whether the report renders inside the app shell
 * (preview) or as the standalone offline file. Anchor links also scroll natively,
 * so navigation still works even with JS disabled. Defined locally (not a
 * @/components/stocks import) so the report↔page section drift guard ignores it.
 */
function ReportNav() {
  const navRef = useRef<HTMLElement>(null);
  // Offset = the sticky nav's current bottom (≈45 when stuck) + a gap that clears
  // the groups' scroll-margin-top (64px), so a just-clicked section reliably
  // counts as active rather than leaving the previous one highlighted.
  const { active, setActive, lock } = useScrollSpy(
    NAV_IDS,
    () => (navRef.current?.getBoundingClientRect().bottom ?? 45) + 24,
  );

  return (
    <nav ref={navRef} className="report-nav" aria-label="Report sections">
      {NAV.map(({ id, label }) => {
        const isActive = active === id;
        return (
          <a
            key={id}
            href={`#${id}`}
            onClick={() => {
              // Highlight immediately + lock so the smooth anchor scroll doesn't
              // walk the highlight through intervening sections.
              setActive(id);
              lock();
            }}
            className={cn('report-nav-pill', isActive && 'is-active')}
            aria-current={isActive ? 'true' : undefined}
          >
            {label}
          </a>
        );
      })}
    </nav>
  );
}

/**
 * Honest stand-in for the cycle block when the Major Cycle couldn't be computed
 * for the chosen horizon (mirrors the live page's CycleNotice). Without it the
 * report would silently drop the rating badges / KPI / Verdict / Thesis /
 * Scorecard with no explanation. Uses the stable `.card` classes + inline styles
 * so it renders identically in the offline bundle (no Tailwind-scan dependency).
 */
function CycleUnavailableNotice({ horizonLabel }: { horizonLabel: string }) {
  return (
    <div className="card card--stack-base" role="note">
      <div className="card-header">
        <h3 className="card-title">Major Cycle — not available at this horizon</h3>
      </div>
      <div className="card-body">
        <p style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
          The <strong>{horizonLabel}</strong>{' '}Major Cycle needs more price history than
          this stock has, so the overall rating, verdict and scorecard aren&apos;t
          included for this horizon. A shorter horizon would include them. The price
          chart, financials and sentiment sections below still apply.
        </p>
      </div>
    </div>
  );
}

/**
 * The full Stock-Detail analysis rendered as a single-column report. This is the
 * ONE source of truth for the report layout, and it now has exactly one consumer:
 * the offline interactive report file (web/report-bundle/entry.tsx mounts it
 * client-side from the inlined `__REPORT_DATA__` JSON, so it behaves exactly like
 * the live site with no server or network). An on-screen preview page rendered it
 * server-side until 2026-07-29; nothing ever linked there, so it was removed.
 *
 * Sections are grouped under the same five anchors the live page + subnav use, so
 * the report's section-nav scrolls identically. Every section component is a
 * self-contained client island driven purely by props — which is what makes the
 * offline bundle possible. The logo is a data: URL (no next/image) so the offline
 * file needs nothing from the network.
 *
 * IMPORTANT: the set of section components rendered here must stay in sync with
 * the live detail page (web/app/(app)/stocks/[market]/[ticker]/page.tsx). The CI
 * guard web/scripts/check-report-sections.mjs fails the build if they diverge.
 */
export function ReportDocument({ data }: { data: ReportData }) {
  const {
    stock,
    cycle,
    benchmarks,
    medians,
    market,
    horizonLabel,
    generated,
    logoDataUrl,
    lastClose,
  } = data;
  // Canonical yfinance-native ticker (e.g. "BHP.AX") — what the charts key on.
  const stored = stock.ticker;

  return (
    <div id="report-root" className="report-doc">
      <header className="report-header">
        <div className="report-brand">
          {/* Plain <img> with an inlined data: URL — works offline, no next/image. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoDataUrl} alt="MajorCycle" width={32} height={32} />
          <div>
            {/* ⚠️ NOT the h1, though it was for one afternoon — audit 5A-114.
                The document's heading is the company's name, which `StockHeader`
                supplies a few lines below (it is an h1 there for the live page too).
                A report about Apple is titled "Apple Inc."; "MajorCycle" is the
                masthead, and making the masthead the heading gave the file two h1s
                the moment the page got a real one. Same classes, so nothing moves. */}
            <div className="report-brand-name">MajorCycle</div>
            <div className="report-brand-sub">Major Cycle analysis report</div>
          </div>
        </div>
        {/* Ticker + company name intentionally omitted — the identity block
            (StockHeader) directly below shows them with price + rating badges, so
            the header stays a branding/context band (horizon, date, disclaimer). */}
        <div className="report-meta">
          <div className="report-meta-line">
            Horizon: {horizonLabel} · Generated {generated}
          </div>
        </div>
        <p className="report-disclaimer">
          Information only — not financial advice. Educational/informational analysis of
          public data; conduct your own independent due diligence.
        </p>
      </header>

      <ReportNav />

      <div className="report-body">
        {/* Above the header, for the same reason as on the page — and with more
            force here. The download travels away from the site and outlives it:
            somebody opening this file months later has no other way to learn that
            the figures inside stopped moving. Renders nothing for a live stock.

            ⚠️ NOT wrapped in <ReportSection>, deliberately. That helper always
            emits `<div class="report-section">` whatever it is given, so wrapping a
            component that returns null for 866 of 871 stocks would have put an empty
            padded box at the top of almost every report ever downloaded — a defect
            introduced by the fix for another one. The notice brings its own card. */}
        <DelistedNotice stock={stock} />

        <section id="sec-thesis" className="report-group">
          {/* ⚠️ The identity strip is FIRST and the group heading follows it, because
              the strip carries this document's h1 (the company's name) and an h1 may
              not come after an h2. Only the invisible heading moved. */}
          <ReportSection>
            <StockHeader
              stock={stock}
              badgeSlot={
                cycle ? (
                  <BadgeRow
                                  valuationZone={cycle.valuationZone}
                    analystRecommendation={stock.fundamentals.analystRecommendation}
                    numAnalysts={stock.fundamentals.numAnalystOpinions}
                  />
                ) : null
              }
            />
          </ReportSection>
          <h2 className="sr-only">{sectionHeading('sec-thesis')}</h2>
          {!cycle && (
            <ReportSection>
              <CycleUnavailableNotice horizonLabel={horizonLabel} />
            </ReportSection>
          )}
          {cycle && (
            <ReportSection>
              {/* The report is premium end-to-end: both the page and its data route
                  refuse an unentitled viewer before this renders, so reaching here
                  already means entitled. */}
              <KpiStrip cycle={cycle} entitled />
            </ReportSection>
          )}
          {cycle && (
            <ReportSection>
              <VerdictCard
                cycle={cycle}
                fundamentals={stock.fundamentals}
                currency={stock.fundamentals.currency}
              />
            </ReportSection>
          )}
          <ReportSection>
            <CompanyOverview overview={stock.companyOverview} />
          </ReportSection>
          {cycle && (
            <ReportSection>
              <ThesisInsights
                cycle={cycle}
                fundamentals={stock.fundamentals}
                currency={stock.fundamentals.currency}
                priceBars={stock.priceBars}
              />
            </ReportSection>
          )}
        </section>

        <section id="sec-scorecard" className="report-group">
          <h2 className="sr-only">{sectionHeading('sec-scorecard')}</h2>
          {cycle ? (
            <ReportSection>
              <SnowflakeRadar cycle={cycle} />
            </ReportSection>
          ) : (
            <ReportSection>
              <div className="card card--stack-base" role="note">
                <div className="card-header">
                  <h3 className="card-title">Scorecard</h3>
                </div>
                <div className="card-body">
                  <p style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                    The financial-health scorecard isn&apos;t available at this Major Cycle
                    horizon — see the note above.
                  </p>
                </div>
              </div>
            </ReportSection>
          )}
        </section>

        <section id="sec-cycle" className="report-group">
          <h2 className="sr-only">{sectionHeading('sec-cycle')}</h2>
          <ReportSection>
            {/* Technical Levels is the chart's figure row, as on the page (Stage 5). */}
            <PriceChart
              priceBars={stock.priceBars}
              ticker={stored}
              figures={
                stock.priceBars.length > 0 ? (
                  <TechnicalLevels
                    priceBars={stock.priceBars}
                    currency={stock.fundamentals.currency}
                    embedded
                  />
                ) : null
              }
            />
          </ReportSection>
          {cycle && (
            <ReportSection>
              <DrawdownOverlay priceBars={stock.priceBars} cycle={cycle} />
            </ReportSection>
          )}
          {lastClose != null && (
            <ReportSection>
              <AnalystTargetTrack
                fundamentals={stock.fundamentals}
                currentClose={lastClose}
                currency={stock.fundamentals.currency}
                priceBars={stock.priceBars}
              />
            </ReportSection>
          )}
          {stock.priceBars.length > 0 && (
            <ReportSection>
              <RelativePerformance
                ticker={stored}
                market={market}
                priceBars={stock.priceBars}
                benchmarks={benchmarks}
              />
            </ReportSection>
          )}
        </section>

        <section id="sec-fundamentals" className="report-group">
          <h2 className="sr-only">{sectionHeading('sec-fundamentals')}</h2>
          <ReportSection>
            {/* Statement figures use the REPORTING currency — see
                statementCurrency(). The on-page section does the same. */}
            <EarningsHistory
              earningsHistory={stock.earningsHistory ?? []}
              currency={statementCurrency(stock.fundamentals)}
              currencyNote={reportingCurrencyNote(stock.fundamentals)}
            />
          </ReportSection>
          <ReportSection>
            <QuarterlyFinancials
              incomeStatementQuarterly={stock.incomeStatementQuarterly}
              cashflowQuarterly={stock.cashflowQuarterly}
              incomeStatementAnnual={stock.incomeStatementAnnual}
              cashflowAnnual={stock.cashflowAnnual}
              currency={statementCurrency(stock.fundamentals)}
              currencyNote={reportingCurrencyNote(stock.fundamentals)}
            />
          </ReportSection>
          <ReportSection>
            <ValuationHistory
              unavailableReason={peHistoryUnavailableReason(stock.fundamentals)}
              peHistory={stock.peHistory ?? []}
              currentPe={stock.fundamentals.pe}
              lossMaking={(stock.fundamentals.netMargin ?? 0) < 0}
            />
          </ReportSection>
          <ReportSection>
            <BalanceSheet
              balanceSheetAnnual={stock.balanceSheetAnnual}
              fundamentals={stock.fundamentals}
            />
          </ReportSection>
          <ReportSection>
            <DividendHistory
              dividendHistory={stock.fundamentals.dividendHistory}
              fundamentals={stock.fundamentals}
              currentClose={lastClose}
            />
          </ReportSection>
          <ReportSection>
            <MetricsTable
              fundamentals={stock.fundamentals}
              industry={stock.industry}
              sector={stock.sector}
              market={market}
              medians={medians}
            />
          </ReportSection>
        </section>

        <section id="sec-sentiment" className="report-group">
          <h2 className="sr-only">{sectionHeading('sec-sentiment')}</h2>
          <ReportSection>
            <SmartMoneyActivity
              insiderTransactions={stock.insiderTransactions}
              analystUpgradesDowngrades={stock.analystUpgradesDowngrades}
              priceBars={stock.priceBars}
              currency={stock.fundamentals.currency}
            />
          </ReportSection>
          <ReportSection>
            <OwnershipStructure
              topHolders={stock.topHolders}
              fundamentals={stock.fundamentals}
            />
          </ReportSection>
          <ReportSection>
            <ShortInterest fundamentals={stock.fundamentals} />
          </ReportSection>
          <ReportSection>
            <NewsFeed news={stock.news} />
          </ReportSection>
        </section>
      </div>
    </div>
  );
}
