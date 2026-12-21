'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Play } from 'lucide-react';

import { UpgradeDialog } from '@/components/UpgradeDialog';
import { useMinWidth } from '@/lib/useMinWidth';
import { PremiumLockInlineCta } from '@/components/stocks/PremiumLock';
import { Dialog, DialogSheetContent, DialogTitle } from '@/components/ui/dialog';
import { hasSpareFreeTicket, startFreeRun, useAnalysis } from '@/lib/analysis';
import { useHydrated } from '@/lib/useHydrated';
import { track } from '@/lib/analytics';
import { buildListCards, type Basket, type ListCardId } from '@/lib/baskets';
import { FREE_SCREENER_RUNS } from '@/lib/freeRuns';
import { PRESETS } from '@/lib/presets';
import { CUSTOMISE_INLINE_MIN_PX } from '@/lib/shell';
import type { AnalyzeRequest, IndexMembership } from '@/lib/types';
import type { UniverseStock } from '@/lib/universe.server';

import { ListCards } from './BasketPicker';
import { CustomisePanel } from './CustomisePanel';
import { HorizonCard, validateHorizon, type HorizonValue } from './HorizonSettings';
import { InterruptedRunNotice } from './InterruptedRunNotice';
import { LastAnalysisCard } from './LastAnalysisCard';
import { RunComplete } from './RunComplete';
import { RunProgress } from './RunProgress';
import { invalidateBillingContext } from '@/lib/billingContextClient';
import { takeOfferChoice } from '@/lib/freeScreenOffer';
import { DENIAL_COPY } from '@/lib/denialCopy';
import type { AccessDenialReason } from '@/lib/entitlement';
import { useTourView } from '@/lib/tour/store';

const LARGE_RUN_THRESHOLD = 100;

/** What the onboarding tour screens on: Long-Term, the method's most conservative setting. */
const LONG_HORIZON: HorizonValue = { preset: 'long', ...PRESETS.long };

const DEFAULT_HORIZON: HorizonValue = {
  preset: 'medium',
  pullbackThreshold: PRESETS.medium.pullbackThreshold,
  profitThreshold: PRESETS.medium.profitThreshold,
  lookbackBars: PRESETS.medium.lookbackBars,
};

/*
 * Whether a screen was started from this page in THIS TAB, and whether the reader has
 * changed their choice since. Module-level, like the run itself (lib/analysis.tsx): a
 * reader who starts a screen, reads a Learn page and comes back must find its summary
 * where the button was, not an "earlier analysis" card. A reload starts afresh.
 */
const tabRun = { started: false, changedSince: false };

/**
 * The Screener (simplify plan, Stage 2 — owner-approved 2026-12-10).
 *
 * On the page: four list cards, three horizon cards, "Customise", and ONE main button.
 * Everything else — more lists, search, sectors, industries, the selected list, the
 * three horizon numbers, the CSV import — sits in Customise, which ADDS to the
 * selection where a list card REPLACES it.
 *
 * The run area under the cards holds one thing at a time: the Run button, the live
 * progress while a screen runs, the summary when it finishes (until the reader changes
 * their choice), or — for a free reader with no screens left — the way to subscribe.
 * On a phone it is pinned above the tab bar, within thumb reach (`.run-dock`).
 */
/** The sentence form of the Run button's label when no free screens are left. */
const UPGRADE_VERB: Record<string, string> = {
  Resubscribe: 'resubscribe',
  Subscribe: 'subscribe',
  'Update card': 'update your card',
  'Go to your account': 'finish your plan on the Account page',
};

export function RunAnalysis({
  universe,
  membership,
  retired,
  defaultList,
  freeRunsLeft: initialFreeLeft = null,
  upgradeLabel = 'Start your free trial',
  denialReason = null,
}: {
  universe: UniverseStock[];
  membership: IndexMembership;
  /** Tickers that have stopped trading — named, and left out, by the CSV import. */
  retired: string[];
  /** The reader's own market's list, which the screener starts on (lib/baskets.ts). */
  defaultList: ListCardId;
  /**
   * A FREE account's remaining free screens (lib/freeRuns.ts); null for a subscriber.
   * Only a display: the database counts them and the proxy enforces them.
   */
  freeRunsLeft?: number | null;
  /** What the subscribe button says once the free screens are used — the server knows
   *  whether this reader has had a trial or a plan before. */
  upgradeLabel?: string;
  /** Why a free reader has no access (lib/entitlement.ts) — for the paywall event only. */
  denialReason?: AccessDenialReason | null;
}) {
  const router = useRouter();
  const analysis = useAnalysis();
  const { progress, results, unavailable, runMeta, params, lastRun, run, cancel, refreshLastRun } =
    analysis;

  /*
   * Ask for the last run's history here rather than in the provider: the provider
   * wraps every signed-in page, and this is the only screen that shows it (audit F-022).
   */
  useEffect(() => {
    void refreshLastRun();
  }, [refreshLastRun]);

  const lists = useMemo(() => buildListCards(membership, defaultList), [membership, defaultList]);
  const [ownList, setActiveList] = useState<string | null>(defaultList);
  const [ownSelected, setSelected] = useState<string[]>(
    () => lists.find((b) => b.id === defaultList)?.resolve(universe) ?? [],
  );
  const [ownHorizon, setHorizonState] = useState<HorizonValue>(DEFAULT_HORIZON);

  // While the onboarding tour stands on this page (steps 3–5, and until step 6 has left it) the choices shown are the
  // TOUR's — nothing pressed until the reader presses it — and the page is only the
  // setup: no last-analysis card, no summary of an earlier screen. The reader's own
  // selection underneath is untouched.
  const view = useTourView();
  const tour = view && view.step <= 6 ? view : null;
  const tourMarket = tour ? tour.market : null;
  const activeList = tour ? tourMarket : ownList;
  const tourSelected = useMemo(
    () => lists.find((b) => b.id === tourMarket)?.resolve(universe) ?? [],
    [tourMarket, lists, universe],
  );
  const selected = tour ? tourSelected : ownSelected;
  const horizon = tour ? LONG_HORIZON : ownHorizon;
  const [customOpen, setCustomOpen] = useState(false);
  const wide = useMinWidth(CUSTOMISE_INLINE_MIN_PX);
  // On a desktop the toggle and the in-place card swap places, so the button that was
  // pressed leaves the page. Focus follows: to "Hide" on opening, back to the toggle on
  // hiding — never dropped to the top of the document.
  const hideRef = useRef<HTMLButtonElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const focusAfter = useRef<'hide' | 'toggle' | null>(null);
  useEffect(() => {
    if (focusAfter.current === 'hide') hideRef.current?.focus();
    else if (focusAfter.current === 'toggle') toggleRef.current?.focus();
    focusAfter.current = null;
  }, [customOpen]);
  const [hasRun, setHasRunState] = useState(tabRun.started);
  // The finished screen's summary stays where the Run button was until the reader
  // changes what they are asking for; then the button comes back.
  const [changedSinceRun, setChangedState] = useState(tabRun.changedSince);
  const setHasRun = (v: boolean) => {
    tabRun.started = v;
    setHasRunState(v);
  };
  const setChangedSinceRun = (v: boolean) => {
    tabRun.changedSince = v;
    setChangedState(v);
  };
  const [upgradeOpen, setUpgradeOpen] = useState(false);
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

  // Where the current selection came from (`default_sp500`, `basket_mag7`, `sector`,
  // `search`, `csv`, `rerun`) — sent with `run_screen` so a screen can be read by how it
  // was built. Labels we write, never the tickers. Emptied with the selection.
  const sources = useRef<Set<string>>(new Set([`default_${defaultList}`]));

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const knownTickers = useMemo(() => new Set(universe.map((s) => s.ticker)), [universe]);
  const retiredTickers = useMemo(() => new Set(retired), [retired]);

  const pickList = (basket: Basket) => {
    sources.current = new Set([`basket_${basket.id}`]);
    setSelected(basket.resolve(universe));
    setActiveList(basket.id);
    setChangedSinceRun(true);
  };

  const addTickers = (tickers: string[], source: string) => {
    sources.current.add(source);
    setActiveList(null);
    setChangedSinceRun(true);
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

  const removeTicker = (ticker: string) => {
    setActiveList(null);
    setChangedSinceRun(true);
    setSelected((prev) => prev.filter((t) => t !== ticker));
  };
  const clearSelected = () => {
    sources.current.clear();
    setActiveList(null);
    setChangedSinceRun(true);
    setSelected([]);
  };
  const setHorizon = (v: HorizonValue) => {
    setChangedSinceRun(true);
    setHorizonState(v);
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
    const source = tour ? 'tour' : [...sources.current].sort().join('+').slice(0, 100) || 'none';
    if (!isFree) {
      track('run_screen', { tickers: req.tickers.length, preset: req.preset, built_from: source, free: false });
      setHasRun(true);
      setChangedSinceRun(false);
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
    setChangedSinceRun(false);
    void run(req, ticket.ticket).then(() => setSpareCheck((n) => n + 1));
    // Re-read the server's view so the header chip and the rail's count follow. The run
    // itself lives at module level and is unaffected.
    router.refresh();
  };

  const rerun = (req: AnalyzeRequest) => {
    sources.current = new Set(['rerun']);
    setSelected(req.tickers);
    setActiveList(null);
    if (req.preset === 'custom') {
      setHorizonState({
        preset: 'custom',
        pullbackThreshold: req.pullbackThreshold ?? DEFAULT_HORIZON.pullbackThreshold,
        profitThreshold: req.profitThreshold ?? DEFAULT_HORIZON.profitThreshold,
        lookbackBars: req.lookbackBars ?? DEFAULT_HORIZON.lookbackBars,
      });
    } else {
      const p = PRESETS[req.preset];
      setHorizonState({ preset: req.preset, ...p });
    }
    // No free screens left: the list is loaded for them, and the button answers with the
    // way to keep screening rather than with nothing (startRun would silently return).
    if (isFree && freeLeft <= 0 && !spare) {
      setChangedSinceRun(true);
      setUpgradeOpen(true);
      return;
    }
    void startRun(req);
  };

  const finished = !progress.running && runMeta?.finishedAt != null;
  // The summary of a screen run in THIS visit, where the Run button was.
  const justFinished = finished && hasRun && !changedSinceRun && !tour;
  const showDone = justFinished && results.length > 0;
  // A screen that scored nothing (cancelled at once, or every request failed) says so
  // ABOVE the Run button rather than in its place: there are no results to go to, and
  // the next step is to run again — on a kept free ticket, when there is one.
  const showEmpty = justFinished && results.length === 0;
  const dockInFlow = showDone || showEmpty;
  // Not after a run this tab was cut off from (owner, 2026-10-03): `lastRun` is the last
  // run that FINISHED, so beside "your last run did not finish" it offered to re-run an
  // older, different screen as if it were the one just lost.
  const quiet = !progress.running && !hasRun && analysis.interrupted == null && !tour;
  // Results this browser kept from an earlier visit (lib/analysis.tsx) — "View" opens them.
  const stored = quiet && finished && runMeta != null && params != null ? { runMeta, params } : null;
  const runtimeMs =
    runMeta?.finishedAt != null
      ? new Date(runMeta.finishedAt).getTime() - new Date(runMeta.startedAt).getTime()
      : 0;

  // Keep the run area in view when a screen starts — on a wide screen it sits below
  // the Customise card, which can be tall.
  const dockRef = useRef<HTMLDivElement>(null);
  const wasRunning = useRef(false);
  useEffect(() => {
    if (progress.running && !wasRunning.current) {
      dockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    wasRunning.current = progress.running;
  }, [progress.running]);
  // …and bring the summary into view when a screen finishes, now it is in the page.
  useEffect(() => {
    if (dockInFlow) dockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [dockInFlow]);

  // The pinned run area's height, for the page's padding and for the browser's
  // scroll-into-view (globals.css, `--run-dock-h`), so nothing hides behind it. Zero
  // wherever it is not pinned.
  useEffect(() => {
    const el = dockRef.current;
    if (!el) return undefined;
    const root = document.documentElement;
    const measure = () => {
      const pinned = getComputedStyle(el).position === 'fixed';
      root.style.setProperty('--run-dock-h', pinned ? `${Math.ceil(el.getBoundingClientRect().height)}px` : '0px');
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      root.style.removeProperty('--run-dock-h');
    };
    // Re-measured when the summary takes the button's place: it is not pinned.
  }, [dockInFlow]);

  const exampleRun = tour?.example === true;
  const noFreeLeft = isFree && freeLeft <= 0 && !spare && !progress.running && !exampleRun;
  // The same event the lock page sent when this state WAS the lock page, so the
  // funnel reads the same before and after the redesign.
  useEffect(() => {
    if (!noFreeLeft) return;
    track('view_paywall', {
      feature: 'Run Analysis',
      location: 'page',
      reason: denialReason ?? 'no_subscription',
      free_used: FREE_SCREENER_RUNS,
    });
  }, [noFreeLeft, denialReason]);
  const panel = (
    <CustomisePanel
      universe={universe}
      selected={selected}
      selectedSet={selectedSet}
      knownTickers={knownTickers}
      retiredTickers={retiredTickers}
      horizon={horizon}
      onHorizonChange={setHorizon}
      onAdd={addTickers}
      onRemove={removeTicker}
      onClear={clearSelected}
      wide={wide}
    />
  );

  return (
    <div className="run-page max-w-[860px]" data-free-runs={isFree ? freeLeft : undefined}>
      <p className="mb-3.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
        Find the best opportunities in the market, ranked on financial health, valuation and
        cycle payoff.
      </p>

      {!tour && <InterruptedRunNotice />}

      {/* A subscription that lapsed PART WAY through a run (most plausibly a trial
          expiring mid-screen). Without this the aborted chunks would read as
          "unavailable" tickers, which looks like a broken app rather than a
          billing state the user can act on. */}
      {analysis.lapsed && (
        <div
          className="mb-3.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-stripe)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--text-secondary)]"
          role="alert"
        >
          <strong className="text-[var(--text-primary)]">Your access ended mid-run.</strong>{' '}
          The analysis stopped because this account no longer has an active
          subscription. Anything already scored is still shown below.{' '}
          <PremiumLockInlineCta feature="Run Analysis" />.
        </div>
      )}

      {stored ? (
        <LastAnalysisCard
          tickerCount={stored.runMeta.tickerCount}
          preset={stored.params.preset}
          startedAt={stored.runMeta.startedAt}
          canView={results.length > 0}
          onView={() => router.push('/results')}
          onRerun={() => rerun(stored.params)}
        />
      ) : (
        quiet &&
        lastRun && (
          <LastAnalysisCard
            tickerCount={lastRun.tickerCount}
            preset={lastRun.preset}
            startedAt={lastRun.startedAt}
            canView={false}
            onView={() => router.push('/results')}
            onRerun={() =>
              rerun({
                tickers: lastRun.tickers,
                preset: lastRun.preset,
                ...(lastRun.preset === 'custom'
                  ? {
                      pullbackThreshold: lastRun.pullbackThreshold,
                      profitThreshold: lastRun.profitThreshold,
                      lookbackBars: lastRun.lookbackBars,
                    }
                  : {}),
              })
            }
          />
        )
      )}

      <div className="flex flex-col gap-3.5">
        <section className="card" aria-labelledby="run-lists-title">
          <div className="card-header">
            <h2 id="run-lists-title" className="card-title">
              Choose what to analyse
            </h2>
          </div>
          <div className="card-body">
            <ListCards lists={lists} active={activeList} allCount={universe.length} onPick={pickList} />
          </div>
        </section>

        <HorizonCard value={tour && tour.step < 5 ? null : horizon} onChange={setHorizon} />

        {wide && customOpen ? (
          <section className="card" aria-labelledby="run-customise-title" id="run-customise">
            <div className="card-header">
              <h2 id="run-customise-title" className="card-title">
                Customise
              </h2>
              <button
                ref={hideRef}
                type="button"
                onClick={() => {
                  focusAfter.current = 'toggle';
                  setCustomOpen(false);
                }}
                aria-expanded
                aria-controls="run-customise"
                className="text-[11px] font-semibold text-[var(--brand-mid)] hover:text-[var(--brand-deep)]"
              >
                Hide
              </button>
            </div>
            <div className="card-body">{panel}</div>
          </section>
        ) : (
          <div>
            <button
              ref={toggleRef}
              type="button"
              onClick={() => {
                if (wide) focusAfter.current = 'hide';
                setCustomOpen(true);
              }}
              aria-haspopup={wide ? undefined : 'dialog'}
              aria-expanded={wide ? false : undefined}
              className="adv-toggle"
              data-customise-toggle
            >
              <ChevronRight className="adv-caret h-3.5 w-3.5" aria-hidden="true" />
              Customise
            </button>
          </div>
        )}

        {/* The run area: one thing at a time. Pinned above the tab bar on a phone. */}
        {/* The finished summary is tall (~260px), so on a phone it sits in the page rather
            than pinned over two-thirds of the screen; only the button and the live
            progress are pinned. */}
        <div ref={dockRef} className={dockInFlow ? 'run-dock run-dock--flow' : 'run-dock'} data-run-dock>
          {progress.running && runMeta ? (
            <RunProgress
              progress={progress}
              runMeta={runMeta}
              resultCount={results.length}
              unavailableCount={unavailable.length}
              onCancel={cancel}
            />
          ) : showDone ? (
            <RunComplete
              results={results}
              unavailableCount={unavailable.length}
              runtimeMs={runtimeMs}
              cancelled={runMeta?.cancelled ?? false}
            />
          ) : exampleRun ? (
            /* The tour's stored example screen: the tour answers this button, not a run. */
            <div>
              <button type="button" disabled={tour!.step < 5} className="btn-run" data-tour-example>
                <Play className="h-4 w-4" aria-hidden="true" />
                Show the example screen
              </button>
              <p className="mt-2 text-center text-[12px] text-[var(--text-muted)]">
                Example screen · uses none of your screens
              </p>
            </div>
          ) : noFreeLeft ? (
            <div className="flex flex-col gap-2.5">
              <p
                className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--text-secondary)]"
                data-no-free-screens
              >
                <strong className="text-[var(--text-primary)]">
                  {DENIAL_COPY[denialReason ?? 'no_subscription'] && denialReason !== 'canceled'
                    ? `${DENIAL_COPY[denialReason!]!.title}.`
                    : `You have used your ${FREE_SCREENER_RUNS} free screens.`}
                </strong>{' '}
                Your results stay on the{' '}
                <Link
                  href="/results"
                  className="font-semibold text-[var(--brand-mid)] underline underline-offset-2 hover:text-[var(--brand-deep)]"
                >
                  Results page
                </Link>
                . To keep screening,{' '}
                {UPGRADE_VERB[upgradeLabel] ?? 'start your free trial'}
                .
              </p>
              <button type="button" onClick={() => setUpgradeOpen(true)} className="btn-run">
                {upgradeLabel}
              </button>
            </div>
          ) : (
            <div>
              {showEmpty && (
                <div className="mb-2.5">
                  <RunComplete
                    results={results}
                    unavailableCount={unavailable.length}
                    runtimeMs={runtimeMs}
                    cancelled={runMeta?.cancelled ?? false}
                  />
                </div>
              )}
              {freeError && (
                <p role="alert" className="mb-2 text-center text-[12px] text-[var(--status-danger-ink)]">
                  {freeError}
                </p>
              )}
              {horizonError && (
                <button
                  type="button"
                  onClick={() => {
                    if (wide) focusAfter.current = 'hide';
                    setCustomOpen(true);
                  }}
                  className="mb-2 block w-full text-center text-[11px] font-semibold text-[var(--status-danger-ink)] underline"
                >
                  A custom value needs fixing — open Customise to see which.
                </button>
              )}
              <button
                type="button"
                disabled={!canRun || (tour != null && tour.step < 5)}
                onClick={() => void startRun(buildRequest())}
                className="btn-run"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {selected.length > 0 ? `Run Analysis · ${selected.length}` : 'Run Analysis'}
              </button>
              {selected.length === 0 ? (
                <p className="mt-2 text-center text-[12px] text-[var(--text-muted)]">
                  Pick a list above, or add stocks under Customise.
                </p>
              ) : isFree && !spare ? (
                /* Kept from the old free-screens box (code wins over the drawing): a tap
                   here uses something limited, so the page says so before it is used,
                   and the way to see what a subscription adds stays one tap away. */
                <p className="mt-2 text-center text-[12px] text-[var(--text-muted)]" data-free-note>
                  Uses 1 of your {freeLeft} free screen{freeLeft === 1 ? '' : 's'}
                  {selected.length > LARGE_RUN_THRESHOLD ? ' · may take a minute or two' : ''} ·{' '}
                  <PremiumLockInlineCta feature="Run Analysis" label="See what's included" />
                </p>
              ) : spare ? (
                <p className="mt-2 text-center text-[12px] text-[var(--text-muted)]">
                  Your last free screen did not finish, so this run does not use another.
                </p>
              ) : (
                selected.length > LARGE_RUN_THRESHOLD && (
                  <p className="mt-2 text-center text-[12px] text-[var(--text-muted)]">
                    May take a minute or two
                  </p>
                )
              )}
            </div>
          )}
        </div>
      </div>

      {!wide && (
        <Dialog open={customOpen} onOpenChange={setCustomOpen}>
          <DialogSheetContent
            aria-describedby={undefined}
            className="min-[768px]:w-[min(560px,calc(100vw-2rem))]"
          >
            <div className="flex-shrink-0 border-b border-[var(--border)] px-[18px] py-[15px] pr-14">
              <DialogTitle className="card-title">Customise</DialogTitle>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-4">{panel}</div>
            <div className="flex-shrink-0 border-t border-[var(--border)] px-[18px] py-3">
              <button type="button" onClick={() => setCustomOpen(false)} className="btn-run">
                Done
              </button>
            </div>
          </DialogSheetContent>
        </Dialog>
      )}

      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} feature="Run Analysis" />
    </div>
  );
}
