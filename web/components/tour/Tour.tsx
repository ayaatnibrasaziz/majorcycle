'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight } from 'lucide-react';

import universe from '@/app/universe-count.json';
import { Button } from '@/components/ui/button';
import { useAnalysis } from '@/lib/analysis';
import { track } from '@/lib/analytics';
import { loadBillingContext, type BillingContext } from '@/lib/billingContextClient';
import { emitDrawdownFocus, type DrawdownFocus } from '@/lib/chartSync';
import { horizonQueryFromRequest } from '@/lib/horizon';
import { urlPartsToTicker } from '@/lib/ticker';
import { exampleDate, hideExample, saveTourProgress, showExample } from '@/lib/tour/client';
import { usesExample, type TourGroup, type TourMarket, type TourProgress } from '@/lib/tour/progress';
import { setTourView } from '@/lib/tour/store';
import type { Market, RunResult } from '@/lib/types';

import { BackButton, Progress } from './Controls';
import { AllSetPanel, HoldPanel, HookPanel, OfferPanel, PlanPanel, ValuePanel } from './Panels';
import { coachCopy, sceneOf, stepAfter, stepBefore, type Target } from './steps';
import type { TourSource } from './TourHost';
import { useOnlyTheLitControl, useStage, type Trouble } from './useStage';

import './tour.css';

/*
 * The onboarding tour (docs/onboarding-plan.md), standing on the live pages.
 *
 * ⚠️ **The pages are not rebuilt for it.** It reads where each control IS from the page, on
 * every frame (`useStage`), so rotating, resizing, a slow chart or a list growing under it
 * cannot leave it pointing at the wrong place. It asks the pages for one thing only: to show
 * themselves as of the step it is on (`lib/tour/store.ts`).
 *
 * ⚠️ **It can always be left** (Finish later, steps 1–15) and can always go on: a screen that
 * fails, a stock with no chart and a list where nothing passes each have their own words.
 */
const RUN_LINES = ['Checking finances…', 'Comparing prices…', 'Measuring falls…'] as const;
const POSITIVE = new Set<string>(['High Conviction', 'Constructive']);
const STOCK_PATH = /^\/stocks\/(us|au|ca)\/([^/]+)$/;
const LONG = horizonQueryFromRequest({ tickers: [], preset: 'long' });

const summary = (rows: RunResult[]) => ({
  scored: rows.length,
  good: rows.filter((r) => POSITIVE.has(r.overallLabel)).length,
});

export function Tour({
  initial,
  source,
  group,
  freeLeft,
  onProgress,
  onExit,
}: {
  initial: TourProgress;
  source: TourSource;
  group: TourGroup;
  freeLeft: number;
  onProgress: (p: TourProgress) => void;
  onExit: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const analysis = useAnalysis();
  const { running } = analysis.progress;
  const [p, setP] = useState<TourProgress>(initial);
  /** After "Finish later" or the last page: the row in Account that brings it back. */
  const [spot, setSpot] = useState(false);
  const [trouble, setTrouble] = useState<Trouble>(null);
  const [opening, setOpening] = useState(false);
  const [runLine, setRunLine] = useState(0);
  const [ctx, setCtx] = useState<BillingContext | null | undefined>(undefined);

  const step = p.step;
  const example = usesExample(group, p.run);
  const panel = !spot && (step <= 2 || step >= 16);
  const [, market, symbol = ''] = /^(us|au|ca)\/(.+)$/.exec(p.stock ?? '') ?? [];
  const ticker = market ? urlPartsToTicker(market as Market, symbol) : null;
  const row = useMemo(
    () => (ticker ? (analysis.results.find((r) => r.ticker === ticker) ?? null) : null),
    [analysis.results, ticker],
  );

  const cardKey = `${spot ? 'spot' : step}|${trouble ?? ''}|${running && step === 5}|${opening}`;
  const root = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const press = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const target = useRef<Target | null>(null);
  const nudge = useRef(0);
  const { page, placed } = useStage({
    root,
    ring,
    press,
    card: cardRef,
    target,
    nudge,
    off: panel,
    spot,
    step,
    running,
    trouble,
    cardKey,
    onTrouble: setTrouble,
    onLost: onExit,
  });

  // ── Moving between steps ──────────────────────────────────────────────────
  const goTo = useCallback((next: number, extra: Partial<TourProgress> = {}) => {
    setTrouble(null);
    setP((cur) => ({ ...cur, ...extra, step: next }));
  }, []);
  const next = () => goTo(stepAfter(step, page, group));
  const back = () => {
    if (step === 8 && page.sheet !== 'closed') {
      // Close the phone's pop-up first, as its own ✕ would.
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return;
    }
    const to = stepBefore(step, page, group);
    goTo(to, to <= 3 ? { market: undefined } : {});
  };

  // Save every step, in order, and tell the shell where we are.
  useEffect(() => {
    onProgress(p);
    saveTourProgress(p);
  }, [p, onProgress]);

  // Count each step once per visit, the first time it is reached.
  const counted = useRef(new Set<number>());
  useEffect(() => {
    if (spot || counted.current.has(step)) return;
    if (counted.current.size === 0 && step === 1) track('tutorial_begin', { source });
    counted.current.add(step);
    track('tour_step', { step, source, plan: group });
  }, [step, spot, source, group]);

  // ── What the pages show for this step ─────────────────────────────────────
  useLayoutEffect(() => {
    setTourView(spot ? null : { step, market: p.market ?? null, example });
  }, [spot, step, p.market, example]);
  useEffect(
    () => () => {
      setTourView(null);
      hideExample();
      emitDrawdownFocus(null);
    },
    [],
  );
  const below = page.current !== null && page.low !== null && page.current <= page.low;
  const focus: DrawdownFocus = spot
    ? null
    : step === 12
      ? 'typical'
      : step === 13
        ? 'low'
        : step === 15 && !below
          ? 'gap'
          : null;
  useEffect(() => emitDrawdownFocus(focus), [focus]);

  // The stored example, whenever it is what this reader is looking at.
  const openExample = useCallback(async (list: TourMarket): Promise<RunResult[] | null> => {
    setOpening(true);
    const rows = await showExample(list);
    setOpening(false);
    setTrouble(rows ? null : 'example');
    return rows;
  }, []);
  const wantExample = !spot && example && step >= 6 ? (p.market ?? 'sp500') : null;
  const shown = analysis.example !== null;
  useEffect(() => {
    if (!wantExample) {
      hideExample();
      return;
    }
    if (shown) return;
    const id = window.setTimeout(() => void openExample(wantExample), 0);
    return () => window.clearTimeout(id);
  }, [wantExample, shown, openExample]);
  const startExample = async () => {
    const list = p.market ?? 'sp500';
    const rows = await openExample(list);
    if (rows) goTo(Math.max(6, step), { run: 'example', market: list, ...summary(rows) });
  };

  // The list on screen is the reader's own LATEST screen, which may not be the one the tour
  // began with: someone who chose "Finish later" and ran another screen before coming back
  // (owner, 2026-12-20, the welcome email's "Take the tour") reads THAT list, so the counts
  // the last page recaps follow it rather than the first one.
  const ownRows = !spot && !example && step >= 6 && step <= 9 && !running ? analysis.results : null;
  useEffect(() => {
    if (!ownRows?.length) return;
    const now = summary(ownRows);
    if (now.scored === p.scored && now.good === p.good) return;
    const id = window.setTimeout(() => setP((cur) => ({ ...cur, ...now })), 0);
    return () => window.clearTimeout(id);
  }, [ownRows, p.scored, p.good]);

  // A reader who picks the tour up on another device has no screen of their own there.
  const lostResults =
    !spot && !example && step >= 6 && step <= 9 && !running && analysis.results.length === 0;
  useEffect(() => {
    if (!lostResults) return;
    // Their last screen is read back from this browser just after the page loads.
    const id = window.setTimeout(() => setP((cur) => ({ ...cur, run: 'example' })), 1500);
    return () => window.clearTimeout(id);
  }, [lostResults]);

  // ── Step 5: the screen itself ─────────────────────────────────────────────
  const sawRun = useRef(false);
  useEffect(() => {
    if (spot || step < 3 || step > 5) {
      sawRun.current = false;
      return;
    }
    const id = window.setTimeout(() => {
      if (running) {
        sawRun.current = true;
        setTrouble(null);
        // Already running when the tour got here: join it rather than start another.
        if (step < 5) setP((cur) => ({ ...cur, step: 5, market: cur.market ?? 'all' }));
      } else if (sawRun.current) {
        sawRun.current = false;
        const ok = analysis.results.length > 0 && !analysis.runMeta?.cancelled && !analysis.lapsed;
        if (ok) goTo(6, { run: 'real', ...summary(analysis.results) });
        else setTrouble('run');
      } else if (step === 5 && document.querySelector('[data-no-free-screens]')) {
        // The last free screen went to another tab: carry on with the example.
        setP((cur) => ({ ...cur, run: 'example' }));
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [spot, step, running, analysis.results, analysis.runMeta, analysis.lapsed, goTo, page]);
  useEffect(() => {
    if (!running || step !== 5) return;
    const id = window.setInterval(() => setRunLine((n) => (n + 1) % RUN_LINES.length), 2600);
    return () => window.clearInterval(id);
  }, [running, step]);

  // ── The right page for this step ──────────────────────────────────────────
  const leaving = useRef(false);
  const onList = useRef(false);
  /** The last pages (16, 17) are up over the stock's page. */
  const atEnd = useRef(false);
  const scene = spot ? 'account' : sceneOf(step);
  const want = { account: '/account', run: '/run', results: '/results', stock: `/stocks/${p.stock}` }[scene];
  useEffect(() => {
    const id = window.setTimeout(() => {
      const onPage = decodeURIComponent(pathname) === want;
      /*
       * The last pages are the end of the tour, so the browser's Back there means "let me
       * out". It used to send the reader back to step 9 (or, picked up on another device,
       * straight back to this page): two people from the ads left the site there on
       * 20 Dec 2026. The tour ends and leaves them where Back took them.
       */
      if (scene === 'stock' && step >= 16 && onPage) atEnd.current = true;
      else if (atEnd.current && scene === 'stock' && step >= 16) {
        if (!leaving.current) {
          track('tour_choice', { step: 'back' });
          const done: TourProgress = { ...p, status: 'done' };
          onProgress(done);
          saveTourProgress(done);
        }
        // The example's list is only there while the tour is.
        if (example && pathname === '/results') router.replace('/run');
        onExit();
        return;
      } else atEnd.current = false;
      if (leaving.current) {
        if (pathname === '/account') onExit();
        return;
      }
      const opened = STOCK_PATH.exec(pathname);
      // A stock page at step 9 is the reader's pick only if it was opened FROM the list. Going
      // Back to step 9 starts on a stock page too, and that one must lead to the list.
      if (step !== 9 || spot) onList.current = false;
      else if (pathname === '/results') onList.current = true;
      if (onList.current && opened) {
        goTo(10, { stock: `${opened[1]}/${decodeURIComponent(opened[2]!)}`, fall: undefined });
        return;
      }
      // Back from a stock is "let me pick another", not a step to undo.
      if (scene === 'stock' && pathname === '/results') {
        goTo(9);
        return;
      }
      const flag = example && (scene === 'run' || scene === 'results');
      if (onPage && (!flag || new URLSearchParams(window.location.search).get('tour') === '1')) return;
      const url = want + (flag ? '?tour=1' : scene === 'stock' ? LONG : '');
      if (onPage) router.replace(url);
      else router.push(url);
    }, 0);
    return () => window.clearTimeout(id);
  }, [pathname, want, scene, spot, step, example, p, router, goTo, onProgress, onExit]);

  // ── The ending ────────────────────────────────────────────────────────────
  const needPlan = step >= 15 || spot;
  useEffect(() => {
    if (!needPlan) return;
    let live = true;
    void loadBillingContext().then((c) => {
      if (live) setCtx(c);
    });
    return () => {
      live = false;
    };
  }, [needPlan]);

  const later = () => {
    track('tour_later', { step, source });
    setP((cur) => ({ ...cur, status: 'later' }));
    setSpot(true);
  };
  const complete = (choice: string) => {
    track('tutorial_complete', { source, plan: group });
    track('tour_choice', { step: choice });
  };
  const finish = (choice: string) => {
    // Back from Stripe's page, they may finish here after all.
    if (!leaving.current) complete(choice);
    leaving.current = false;
    setP((cur) => ({ ...cur, status: 'done' }));
    setSpot(true);
  };
  /**
   * Finished, with the reader on their way somewhere else. Nothing is re-rendered: the form
   * that is about to leave for Stripe must still be in the page when the browser sends it.
   */
  const finishAndGo = (choice: string) => {
    if (leaving.current) return;
    leaving.current = true;
    complete(choice);
    const done: TourProgress = { ...p, status: 'done' };
    onProgress(done);
    saveTourProgress(done);
  };
  const gotIt = () => {
    onExit();
    // Opened from Account, it ends where it was opened. A plan on hold is fixed on this very
    // page too. A first tour hands the reader to their Screener.
    if (p.from !== 'account' && group !== 'hold') router.push('/run');
  };

  useOnlyTheLitControl({
    root,
    ring,
    target,
    nudge,
    panel,
    onPress: (el) => {
      if (spot || (trouble && trouble !== 'run')) return;
      if (step === 3) {
        const list = el.closest<HTMLElement>('.run-list-card')?.dataset.list as TourMarket | undefined;
        if (list) goTo(4, { market: list });
      } else if (step === 4) goTo(5);
      else if (step === 5 && el.closest('[data-tour-example]')) void startExample();
      else if (step === 7) goTo(8);
      else if (step === 8 && (el.closest('th') || el.closest('.rf-show'))) goTo(9);
      else if (step === 10) goTo(11);
    },
  });

  // The stock's fall, read once on its page, travels to the last page with the marker.
  const readFall = scene === 'stock' && !spot ? (row?.currentDrawdownPct ?? page.current) : null;
  useEffect(() => {
    if (readFall == null || readFall > 0) return;
    const fall = Math.round(readFall * 10) / 10;
    const id = window.setTimeout(() => setP((cur) => (cur.fall === fall ? cur : { ...cur, fall })), 0);
    return () => window.clearTimeout(id);
  }, [readFall]);

  // ── The words ─────────────────────────────────────────────────────────────
  const companies = universe.universeCount || null;
  const recap = {
    scored: p.scored ?? null,
    good: p.good ?? null,
    symbol,
    // Kept on the marker once read, so the last page does not grow a box after it appears.
    fall: p.fall ?? row?.currentDrawdownPct ?? page.current,
  };

  let card: ReactNode = null;
  if (spot) {
    const left = group === 'new' || group === 'back' ? freeLeft : 0;
    const where =
      group === 'paid'
        ? 'Your Screener is ready for your next screen.'
        : group === 'hold'
          ? ctx?.reason === 'payment_failed'
            ? 'Update your card on this page to bring the scores back.'
            : 'This page is also where your plan is looked after.'
          : left > 0
            ? `Your ${left === 1 ? 'free screen is' : `${left} free screens are`} waiting on the Screener.`
            : 'Browsing, charts and financials stay free.';
    card = (
      <>
        <h2 className="tour-title">Replay the tour any time</h2>
        <p className="tour-text">{`It lives here in Account. ${where}`}</p>
        <div className="mt-3 flex justify-end">
          <Button onClick={gotIt}>Got it</Button>
        </div>
      </>
    );
  } else if (!panel) {
    const shownFrom = !example ? null : analysis.example ? exampleDate(analysis.example.asOf) : '';
    const copy = coachCopy(step, page, p.scored ?? analysis.results.length, shownFrom);
    let title = copy?.title ?? '';
    let body: ReactNode = copy?.body ?? null;
    let canBack = !(step === 6 && !example);
    let foot: ReactNode =
      copy?.kind === 'next' ? (
        <Button onClick={next} data-tour-next>
          Next <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      ) : (
        <Turn>Your turn</Turn>
      );
    if (trouble === 'run') {
      title = 'That screen didn’t finish';
      body = (
        <p className="tour-text">
          Press Run Analysis to try again, or carry on with a ready-made example. It costs nothing.
        </p>
      );
      foot = (
        <Button onClick={() => void startExample()} disabled={opening}>
          Show an example
        </Button>
      );
    } else if (trouble === 'example') {
      title = 'The example didn’t open';
      body = <p className="tour-text">Check your connection, then try once more.</p>;
      foot = (
        <Button onClick={() => void startExample()} disabled={opening}>
          Try again
        </Button>
      );
    } else if (trouble === 'nochart') {
      title = 'No chart to read here';
      body = (
        <p className="tour-text">This stock’s full history isn’t available right now. Pick another from your list.</p>
      );
      foot = <Button onClick={() => goTo(9)}>Back to the list</Button>;
      canBack = false;
    } else if (trouble === 'slow') {
      title = 'This page is taking its time';
      body = <p className="tour-text">Reload it and the tour carries on from here.</p>;
      foot = <Button onClick={() => window.location.reload()}>Reload</Button>;
    } else if (step === 5 && running) {
      title = 'Running your screen';
      body = (
        <p key={runLine} className="tour-text tour-fade" aria-live="off">
          {RUN_LINES[runLine]}
        </p>
      );
      foot = <Turn>A minute or two</Turn>;
      canBack = false;
    } else if (opening || !page.ready) {
      if (!page.ready) {
        body =
          step >= 10 && step <= 15 ? (
            // Already on the stock's page (Max pressed, the chart redrawing with every year):
            // only the history is still on its way.
            /^\/stocks\/[^/]+\/[^/]+/.test(pathname) ? (
              <p className="tour-text">Loading every year of its history. On a slow connection this can take a few seconds.</p>
            ) : (
              <p className="tour-text">Opening the stock’s page. On a slow connection this can take half a minute.</p>
            )
          ) : null;
      }
      foot = <Turn>{opening ? 'Opening…' : 'Loading…'}</Turn>;
    }
    card = (
      <>
        <Progress step={step} onLater={later} />
        <div key={cardKey} className="tour-swap">
          <h2 className="tour-title">{title}</h2>
          {body}
          <div className="tour-foot">
            {canBack ? <BackButton onClick={back} /> : <span />}
            {foot}
          </div>
        </div>
      </>
    );
  }

  // The page can scroll a little past its end while the tour points at things on it.
  const quiet = step === 5 && !spot && (running || trouble === 'run');
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.tour = panel ? 'panel' : 'coach';
    // The page is dimmed (tour.css lifts the header and bars above the light, dimmed too).
    html.dataset.tourDim = panel || quiet ? 'off' : 'on';
    return () => {
      delete html.dataset.tour;
      delete html.dataset.tourDim;
    };
  }, [panel, quiet]);
  return createPortal(
    <div
      ref={root}
      className="tour-root"
      data-tour-root
      data-step={spot ? 'spot' : step}
      data-kind={panel ? 'panel' : quiet ? 'quiet' : 'coach'}
    >
      <div className="tour-veil" aria-hidden="true" />
      <div ref={ring} className="tour-ring" aria-hidden="true" />
      <div ref={press} className="tour-press" aria-hidden="true" />
      <div
        ref={cardRef}
        // Once placed, the card stays up from step to step and slides to its next place while
        // its words cross-fade; only the first showing (and after a welcome page) fades it in.
        className={`tour-card${!panel && placed !== '' ? ' is-in' : ''}`}
        role="region"
        aria-label="Tour"
        aria-live="polite"
        data-tour-card
      >
        {card}
      </div>
      {!spot && step === 1 && <HookPanel onNext={next} onLater={later} />}
      {!spot && step === 2 && (
        <PlanPanel
          group={group}
          freeLeft={freeLeft}
          companies={companies}
          onNext={next}
          onBack={back}
          onLater={later}
        />
      )}
      {!spot && step === 16 && (
        <ValuePanel
          paid={group === 'paid'}
          symbol={symbol}
          row={row}
          companies={companies}
          onNext={next}
          onBack={back}
        />
      )}
      {!spot &&
        step === 17 &&
        (group === 'paid' ? (
          <AllSetPanel ctx={ctx} recap={recap} onBack={back} onFinish={() => finish('finish')} />
        ) : group === 'hold' ? (
          <HoldPanel ctx={ctx} onBack={back} onDone={() => finish('free')} onLeave={() => finishAndGo('fix')} />
        ) : (
          <OfferPanel
            group={group}
            ctx={ctx}
            freeLeft={freeLeft}
            recap={recap}
            onBack={back}
            onStay={() => finish('free')}
            onCheckout={() => finishAndGo(ctx?.trialUsed ? 'subscribe' : 'trial')}
          />
        ))}
    </div>,
    document.body,
  );
}

function Turn({ children }: { children: string }) {
  return (
    <span className="tour-turn">
      <span className="tour-beat" aria-hidden="true" />
      {children}
    </span>
  );
}
