'use client';

import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

import { AnalystTargetTrack } from '@/components/stocks/AnalystTargetTrack';
import { BalanceSheet } from '@/components/stocks/BalanceSheet';
import { CompanyOverview } from '@/components/stocks/CompanyOverview';
import { DelistedNotice } from '@/components/stocks/DelistedNotice';
import { DividendHistory } from '@/components/stocks/DividendHistory';
import { DrawdownOverlay } from '@/components/stocks/DrawdownOverlay';
import { EarningsHistory } from '@/components/stocks/EarningsHistory';
import { KpiStrip } from '@/components/stocks/KpiStrip';
import { MethodologyModal } from '@/components/stocks/MethodologyModal';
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
import { StockTabPanels } from '@/components/stocks/StockTabPanels';
import { BadgeRow, StockHeader } from '@/components/stocks/StockHeader';
import { TechnicalLevels } from '@/components/stocks/TechnicalLevels';
import { ValuationHistory } from '@/components/stocks/ValuationHistory';
import { VerdictCard } from '@/components/stocks/VerdictCard';
import {
  peHistoryUnavailableReason,
  reportingCurrencyNote,
  statementCurrency,
} from '@/lib/format';
import type { ReportData } from '@/lib/report-types';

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
 * The downloaded report: the Stock page, offline. ONE source of truth for its layout,
 * with one consumer — the offline file (web/report-bundle/entry.tsx mounts it from the
 * inlined `__REPORT_DATA__` JSON, so it runs with no server or network).
 *
 * ⚠️ It LOOKS AND BEHAVES like the Stock page (owner, 12 Dec 2026): the same name,
 * price and key figures on top, the same four tabs (`StockTabPanels`, shared with the
 * page) with the same cards in the same order, and the same folds. It used to be one
 * long page with its own section links; a reader who learnt the page now knows the
 * file. Printing it prints every tab (stock-page.css).
 *
 * What differs, on purpose: a masthead band saying what the file is, when it was made
 * and for which horizon, with Methodology in it (the page keeps Methodology beside the
 * tabs and behind ⋯, which belong to the app's top bar); no Download button (this is
 * the download); and no locks — the report is premium end to end, so reaching it means
 * entitled.
 *
 * IMPORTANT: the set of section components rendered here must stay in sync with the
 * live detail page (web/app/(app)/stocks/[market]/[ticker]/page.tsx). The CI guard
 * web/scripts/check-report-sections.mjs fails the build if they diverge.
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
  const [methodologyOpen, setMethodologyOpen] = useState(false);

  return (
    <div id="report-root" className="report-doc">
      <header className="report-header">
        <div className="report-header-row">
          <div className="report-brand">
            {/* Plain <img> with an inlined data: URL — works offline, no next/image. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoDataUrl} alt="MajorCycle" width={32} height={32} />
            <div>
              {/* ⚠️ NOT the h1 — audit 5A-114. The document's heading is the company's
                  name, which `StockHeader` supplies below (an h1 on the live page too). */}
              <div className="report-brand-name">MajorCycle</div>
              <div className="report-brand-sub">Major Cycle analysis report</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMethodologyOpen(true)}
            aria-haspopup="dialog"
            className="stock-action-secondary"
            title="How this stock is scored"
          >
            <ShieldCheck className="h-[13px] w-[13px]" strokeWidth={1.8} aria-hidden="true" />
            Methodology
          </button>
        </div>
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

      <div className="report-body">
        {/* Above the identity, as on the page: a file opened months later has no other
            way to learn the figures stopped moving. Renders nothing for a live stock. */}
        <DelistedNotice stock={stock} />

        {/* Name, price and key figures above the tabs, as on the page. */}
        <div className="report-identity">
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
          {cycle ? (
            <KpiStrip cycle={cycle} entitled />
          ) : (
            <CycleUnavailableNotice horizonLabel={horizonLabel} />
          )}
        </div>

        <StockTabPanels
          panels={{
            thesis: (
              <>
                {cycle && (
                  <VerdictCard
                    cycle={cycle}
                    fundamentals={stock.fundamentals}
                    currency={stock.fundamentals.currency}
                  />
                )}
                <CompanyOverview overview={stock.companyOverview} />
                {cycle && (
                  <ThesisInsights
                    cycle={cycle}
                    fundamentals={stock.fundamentals}
                    currency={stock.fundamentals.currency}
                    priceBars={stock.priceBars}
                  />
                )}
                {cycle && (
                  <div id="sec-scorecard">
                    <SnowflakeRadar cycle={cycle} />
                  </div>
                )}
              </>
            ),
            cycle: (
              <>
                {/* Technical Levels is the chart's figure row, as on the page. */}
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
                {cycle && <DrawdownOverlay priceBars={stock.priceBars} cycle={cycle} />}
                {stock.priceBars.length > 0 && (
                  <RelativePerformance
                    ticker={stored}
                    market={market}
                    priceBars={stock.priceBars}
                    benchmarks={benchmarks}
                  />
                )}
              </>
            ),
            fundamentals: (
              <>
                {/* Statement figures use the REPORTING currency — see
                    statementCurrency(). The page does the same. */}
                <EarningsHistory
                  earningsHistory={stock.earningsHistory ?? []}
                  currency={statementCurrency(stock.fundamentals)}
                  currencyNote={reportingCurrencyNote(stock.fundamentals)}
                />
                <QuarterlyFinancials
                  incomeStatementQuarterly={stock.incomeStatementQuarterly}
                  cashflowQuarterly={stock.cashflowQuarterly}
                  incomeStatementAnnual={stock.incomeStatementAnnual}
                  cashflowAnnual={stock.cashflowAnnual}
                  currency={statementCurrency(stock.fundamentals)}
                  currencyNote={reportingCurrencyNote(stock.fundamentals)}
                />
                <ValuationHistory
                  unavailableReason={peHistoryUnavailableReason(stock.fundamentals)}
                  peHistory={stock.peHistory ?? []}
                  currentPe={stock.fundamentals.pe}
                  lossMaking={(stock.fundamentals.netMargin ?? 0) < 0}
                />
                <BalanceSheet
                  balanceSheetAnnual={stock.balanceSheetAnnual}
                  fundamentals={stock.fundamentals}
                />
                <DividendHistory
                  dividendHistory={stock.fundamentals.dividendHistory}
                  fundamentals={stock.fundamentals}
                  currentClose={lastClose}
                />
                <MetricsTable
                  fundamentals={stock.fundamentals}
                  industry={stock.industry}
                  sector={stock.sector}
                  market={market}
                  medians={medians}
                />
              </>
            ),
            sentiment: (
              <>
                {lastClose != null && (
                  <AnalystTargetTrack
                    fundamentals={stock.fundamentals}
                    currentClose={lastClose}
                    currency={stock.fundamentals.currency}
                    priceBars={stock.priceBars}
                  />
                )}
                <SmartMoneyActivity
                  insiderTransactions={stock.insiderTransactions}
                  analystUpgradesDowngrades={stock.analystUpgradesDowngrades}
                  priceBars={stock.priceBars}
                  currency={stock.fundamentals.currency}
                />
                <OwnershipStructure
                  topHolders={stock.topHolders}
                  fundamentals={stock.fundamentals}
                />
                <ShortInterest fundamentals={stock.fundamentals} />
                <NewsFeed news={stock.news} />
              </>
            ),
          }}
        />
      </div>

      <MethodologyModal open={methodologyOpen} onOpenChange={setMethodologyOpen} />
    </div>
  );
}
