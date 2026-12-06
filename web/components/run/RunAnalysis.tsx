'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Play } from 'lucide-react';

import { PremiumLockInlineCta } from '@/components/stocks/PremiumLock';
import { hasSpareFreeTicket, startFreeRun, useAnalysis } from '@/lib/analysis';
import { useHydrated } from '@/lib/useHydrated';
import { track } from '@/lib/analytics';
import { FREE_SCREENER_RUNS } from '@/lib/freeRuns';
import { PRESETS } from '@/lib/presets';
import type { AnalyzeRequest, IndexMembership } from '@/lib/types';
import type { UniverseStock } from '@/lib/universe.server';

import { BasketPicker } from './BasketPicker';
import { CsvImport } from './CsvImport';
import {
  HorizonSettings,
  validateHorizon,
  type HorizonValue,
} from './HorizonSettings';
import { InterruptedRunNotice } from './InterruptedRunNotice';
import { LastAnalysisCard } from './LastAnalysisCard';
import { RunComplete } from './RunComplete';
import { RunProgress } from './RunProgress';
import { SelectedTickers } from './SelectedTickers';
import { TickerSearchAdd } from './TickerSearchAdd';
import { invalidateBillingContext } from '@/lib/billingContextClient';
import { takeOfferChoice } from '@/lib/freeScreenOffer';

const LARGE_RUN_THRESHOLD = 100;

const DEFAULT_HORIZON: HorizonValue = {
  preset: 'medium',
  pullbackThreshold: PRESETS.medium.pullbackThreshold,
  profitThreshold: PRESETS.medium.profitThreshold,
  lookbackBars: PRESETS.medium.lookbackBars,
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">{title}</div>
      </div>
      <div className="card-body">{children}</div>
    </div>
  );
}

export function RunAnalysis({
  universe,
  membership,
  retired,
  freeRunsLeft: initialFreeLeft = null,
}: {
  universe: UniverseStock[];
  membership: IndexMembership;
  /** Tickers that have stopped trading — named, and left out, by the CSV import. */
  retired: string[];
  /**
   * A FREE account's remaining free screens (lib/freeRuns.ts); null for a subscriber.
   * Only a display: the database counts them and the proxy enforces them.
   */
  freeRunsLeft?: number | null;
}) {
  const router = useRouter();
  const analysis = useAnalysis();
  const { progress, results, unavailable, runMeta, lastRun, run, cancel, refreshLastRun } =
    analysis;

  /*
   * Ask for the last run's history here rather than in the provider.
   *
   * It used to be fetched on the provider's mount, and the provider wraps every
   * signed-in page — so Browse and Stock Detail both paid for the Supabase client
   * and a database round trip to populate a card only this screen renders
   * (audit F-022). This component is the only consumer of `lastRun`.
   */
  useEffect(() => {
    void refreshLastRun();
  }, [refreshLastRun]);

  const [selected, setSelected] = useState<string[]>([]);
  const [horizon, setHorizon] = useState<HorizonValue>(DEFAULT_HORIZON);
  const [hasRun, setHasRun] = useState(false);
  const isFree = initialFreeLeft !== null;
  const [freeLeft, setFreeLeft] = useState(initialFreeLeft ?? 0);
  const [freeError, setFreeError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  // A kept ticket from a free screen that produced nothing (lib/analysis.tsx): it lets
  // the reader run again even with none left. Read from sessionStorage only once
  // hydrated (the server has none), and re-read whenever a run starts or ends.
  const hydrated = useHydrated();
  const [, setSpareCheck] = useState(0);
  const spare = hydrated && isFree && !progress.running && hasSpareFreeTicket();

  // When a run begins (from either the Run Analysis button or Re-run), smooth-scroll
  // the live progress into view so the owner sees it working without manually
  // scrolling — the progress block renders below the (often tall) selection panel.
  const progressAnchorRef = useRef<HTMLDivElement>(null);
  const wasRunning = useRef(false);
  useEffect(() => {
    if (analysis.progress.running && !wasRunning.current) {
      progressAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    wasRunning.current = analysis.progress.running;
  }, [analysis.progress.running]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const knownTickers = useMemo(() => new Set(universe.map((s) => s.ticker)), [universe]);
  const retiredTickers = useMemo(() => new Set(retired), [retired]);

  // Where the current selection came from (`basket_all`, `sector`, `search`, `csv`,
  // `rerun`) — sent with `run_screen` so a screen can be read by how it was built.
  // Labels we write, never the tickers. Emptied with the selection.
  const sources = useRef<Set<string>>(new Set());
  const addTickers = (tickers: string[], source: string) => {
    sources.current.add(source);
    setSelected((prev) => {
      const set = new Set(prev);
      const next = [...prev];
      for (const t of tickers) {
        const up = t.trim().toUpperCase();
        if (up && !set.has(up)) {
          set.add(up);
          next.push(up);
        }
      }
      return next;
    });
  };

  const removeTicker = (ticker: string) =>
    setSelected((prev) => prev.filter((t) => t !== ticker));
  const clearSelected = () => {
    sources.current.clear();
    setSelected([]);
  };

  const horizonError = validateHorizon(horizon);
  const canRun =
    selected.length > 0 &&
    horizonError === null &&
    !progress.running &&
    !starting &&
    (!isFree || freeLeft > 0 || spare);

  const buildRequest = (): AnalyzeRequest => ({
    tickers: selected,
    preset: horizon.preset,
    ...(horizon.preset === 'custom'
      ? {
          pullbackThreshold: horizon.pullbackThreshold,
          profitThreshold: horizon.profitThreshold,
          lookbackBars: horizon.lookbackBars,
        }
      : {}),
  });

  const startRun = async (req: AnalyzeRequest) => {
    setFreeError(null);
    const source = [...sources.current].sort().join('+').slice(0, 100) || 'none';
    if (!isFree) {
      track('run_screen', { tickers: req.tickers.length, preset: req.preset, built_from: source, free: false });
      setHasRun(true);
      void run(req);
      return;
    }
    // A free screen: the database hands out the ticket and refuses a fourth.
    if (freeLeft <= 0 && !spare) return;
    setStarting(true);
    const ticket = await startFreeRun(req.tickers.length);
    setStarting(false);
    // The count changed (or was found to be used up) without a page load: the next
    // lock or trial window in this tab must re-ask before offering a free screen.
    if (ticket !== 'failed') invalidateBillingContext();
    if (ticket === 'used-up') {
      track('free_screen', { step: 'used_up', tickers: req.tickers.length });
      setFreeLeft(0);
      return;
    }
    if (ticket === 'failed') {
      track('free_screen', { step: 'start_failed', tickers: req.tickers.length });
      setFreeError('Your free screen could not be started. Nothing was used up — please try again.');
      return;
    }
    // A kept ticket was already counted when it was first issued.
    const leftAfter = ticket.reused ? freeLeft : Math.max(0, freeLeft - 1);
    if (!ticket.reused) setFreeLeft(leftAfter);
    track('run_screen', {
      tickers: req.tickers.length,
      preset: req.preset,
      built_from: source,
      free: true,
      free_left: leftAfter,
      reused: ticket.reused,
      // Which "try it free first" offer sent them here, if any (lib/freeScreenOffer.ts).
      source: takeOfferChoice(),
    });
    setHasRun(true);
    void run(req, ticket.ticket).then(() => setSpareCheck((n) => n + 1));
    // Re-read the server's view so the sidebar unpadlocks Results (and padlocks Run
    // after the last one). The run itself lives at module level and is unaffected.
    router.refresh();
  };

  const rerunLast = () => {
    if (!lastRun) return;
    const req: AnalyzeRequest = {
      tickers: lastRun.tickers,
      preset: lastRun.preset,
      ...(lastRun.preset === 'custom'
        ? {
            pullbackThreshold: lastRun.pullbackThreshold,
            profitThreshold: lastRun.profitThreshold,
            lookbackBars: lastRun.lookbackBars,
          }
        : {}),
    };
    sources.current = new Set(['rerun']);
    setSelected(lastRun.tickers);
    void startRun(req);
  };

  const finished = !progress.running && runMeta?.finishedAt != null;
  // Show the summary after a run this session (even if 0 scored — the card has
  // an empty state) or when results were hydrated from a prior session — but not
  // after a cut-off run, when the hydrated results are an EARLIER screen and its
  // "complete" summary would read as the run just lost (owner, 2026-10-03).
  const showComplete =
    finished && (hasRun || (results.length > 0 && analysis.interrupted == null));
  // Returning user with DB history but no in-session results.
  //
  // ⚠️ Not after a run this tab was cut off from (owner, 2026-10-03). `lastRun` is the
  // last run that FINISHED, so beside "your last run did not finish" it offered to re-run
  // an older, different screen as if it were the one just lost.
  const showLastRun =
    !progress.running && !showComplete && lastRun != null && analysis.interrupted == null;
  const runtimeMs =
    runMeta?.finishedAt != null
      ? new Date(runMeta.finishedAt).getTime() - new Date(runMeta.startedAt).getTime()
      : 0;

  return (
    <div className="max-w-[860px]">
      <p className="mb-4 max-w-2xl text-[12px] leading-relaxed text-[var(--text-muted)]">
        Screen a basket or your own list through the Major Cycle + health scoring, then
        rank them. Pick a ready-made basket, search and add, or import a CSV.
      </p>

      <InterruptedRunNotice />

      {/* A subscription that lapsed PART WAY through a run (most plausibly a trial
          expiring mid-screen). Without this the aborted chunks would read as
          "unavailable" tickers, which looks like a broken app rather than a
          billing state the user can act on. */}
      {analysis.lapsed && (
        <div
          className="mb-4 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-stripe)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--text-secondary)]"
          role="alert"
        >
          <strong className="text-[var(--text-primary)]">Your access ended mid-run.</strong>{' '}
          The analysis stopped because this account no longer has an active
          subscription. Anything already scored is still shown below.{' '}
          <PremiumLockInlineCta feature="Run Analysis" />.
        </div>
      )}

      {/* A free account's three screens (lib/freeRuns.ts). Says how many are left and
          what happens after, so the lock that follows is never a surprise. */}
      {isFree && (
        <div
          className="mb-4 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-stripe)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--text-secondary)]"
          data-free-runs={freeLeft}
        >
          <strong className="text-[var(--text-primary)]">
            {freeLeft > 0
              ? `${freeLeft} of ${FREE_SCREENER_RUNS} free screens left.`
              : `You have used your ${FREE_SCREENER_RUNS} free screens.`}
          </strong>{' '}
          {freeLeft > 0
            ? 'Each Run Analysis uses one, with full ratings and rankings. After that the screener is part of the subscription.'
            : 'Your results stay on the Results page. To keep screening,'}{' '}
          <PremiumLockInlineCta
            feature="Run Analysis"
            label={freeLeft > 0 ? "See what's included" : 'start your free trial'}
          />
          .
        </div>
      )}

      {showLastRun && lastRun && (
        <LastAnalysisCard
          lastRun={lastRun}
          canView={false}
          onView={() => router.push('/results')}
          onRerun={rerunLast}
        />
      )}

      <div className="flex flex-col gap-3.5">
        <Section title="Choose what to analyse">
          <div className="space-y-4">
            <div>
              <div className="run-sublabel">Quick baskets</div>
              <BasketPicker universe={universe} membership={membership} onAdd={addTickers} />
            </div>
            <div>
              <div className="run-sublabel">Search &amp; add</div>
              <TickerSearchAdd selected={selectedSet} onAdd={(t) => addTickers([t], 'search')} />
            </div>
            <div>
              <div className="run-sublabel">Import CSV</div>
              <CsvImport
                knownTickers={knownTickers}
                retiredTickers={retiredTickers}
                onAdd={(t) => addTickers(t, 'csv')}
              />
            </div>
            <div className="border-t border-[var(--border)] pt-3.5">
              <SelectedTickers
                tickers={selected}
                onRemove={removeTicker}
                onClear={clearSelected}
              />
            </div>
          </div>
        </Section>

        <Section title="Investing horizon">
          <HorizonSettings value={horizon} onChange={setHorizon} />
        </Section>

        <div>
          {selected.length > LARGE_RUN_THRESHOLD && (
            <p className="mb-2 text-center text-[12px] text-[var(--text-muted)]">
              Screening {selected.length} stocks — this may take a minute or two.
            </p>
          )}
          {freeError && (
            <p role="alert" className="mb-2 text-center text-[12px] text-[var(--status-danger-ink)]">
              {freeError}
            </p>
          )}
          <button
            type="button"
            disabled={!canRun}
            onClick={() => void startRun(buildRequest())}
            className="btn-run"
          >
            <Play className="h-4 w-4" />
            {selected.length > 0 ? `Run Analysis · ${selected.length}` : 'Run Analysis'}
          </button>
          {isFree && (spare || freeLeft > 0) && (
            <p className="mt-2 text-center text-[12px] text-[var(--text-muted)]">
              {spare
                ? 'Your last free screen did not finish, so this run does not use another.'
                : `Uses 1 of your ${freeLeft} free ${freeLeft === 1 ? 'screen' : 'screens'}.`}
            </p>
          )}
        </div>

        {/* Scroll target: a run start brings the live progress (rendered here) into view. */}
        <div ref={progressAnchorRef} style={{ scrollMarginTop: 72 }} className="flex flex-col gap-3.5 empty:hidden">
          {progress.running && runMeta && (
            <RunProgress
              progress={progress}
              runMeta={runMeta}
              resultCount={results.length}
              unavailableCount={unavailable.length}
              onCancel={cancel}
            />
          )}

          {showComplete && (
            <RunComplete
              results={results}
              unavailableCount={unavailable.length}
              runtimeMs={runtimeMs}
              cancelled={runMeta?.cancelled ?? false}
            />
          )}
        </div>
      </div>
    </div>
  );
}
