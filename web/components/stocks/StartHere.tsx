'use client';

import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { X } from 'lucide-react';

import { UpgradeDialog } from '@/components/UpgradeDialog';
import { track } from '@/lib/analytics';
import { tickerToPath, tickerToUrlParts } from '@/lib/ticker';
import {
  START_HERE_STOCKS,
  parseStartHere,
  readStartHere,
  readStartHereRaw,
  shouldShowStartHere,
  subscribeStartHere,
  withOpened,
  writeStartHere,
} from '@/lib/startHere';

/**
 * "New here? Try these three things" — Browse, free accounts only. The rules (when it
 * shows, when it stops, where it is kept) live in lib/startHere.ts.
 *
 * Renders nothing on the server and until the browser has been read, so a reader who
 * closed it never sees it flash back for a frame.
 */
export function StartHereCard({
  userId,
  freeRunsLeft = 0,
}: {
  userId: string;
  /** Free screens left (lib/freeRuns.ts). While any remain, step 3 offers the real screener. */
  freeRunsLeft?: number;
}) {
  // `undefined` on the server and during hydration; the stored string (or null) after.
  const raw = useSyncExternalStore(
    subscribeStartHere,
    () => readStartHereRaw(userId),
    () => undefined,
  );
  const [exampleOpen, setExampleOpen] = useState(false);
  const [exampleAsked, setExampleAsked] = useState(false);
  const visible = raw !== undefined && shouldShowStartHere(parseStartHere(raw));

  // Once per page view, when the card is actually on screen.
  useEffect(() => {
    if (visible) track('start_here', { step: 'shown' });
  }, [visible]);

  if (raw === undefined) return null;
  const state = parseStartHere(raw);
  // Keep the example window mounted while it is open, even if the card goes.
  if (!shouldShowStartHere(state) && !exampleOpen) return null;
  if (!shouldShowStartHere(state)) {
    return (
      <UpgradeDialog open={exampleOpen} onOpenChange={setExampleOpen} feature="Overall Rating" source="start_here" />
    );
  }

  const compareTicker = state.opened[state.opened.length - 1] ?? 'AAPL';

  function dismiss() {
    track('start_here', { step: 'close', opened: state.opened.length });
    writeStartHere(userId, { ...state, dismissed: true });
  }

  function goToSearch() {
    track('start_here', { step: 'search' });
    const box = document.getElementById('browse-search');
    if (!box) return;
    box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    box.focus({ preventScroll: true });
  }

  return (
    <section
      data-testid="start-here"
      data-cta-place="start_here"
      aria-labelledby="start-here-title"
      // A white card like the rest of Browse (2026-12-04 consistency pass): the blue tint
      // made it read as a twin of the Cycle Horizon box directly under it.
      className="relative mb-4 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-sm)]"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Close these tips"
        className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      >
        <X className="h-4 w-4" strokeWidth={2} aria-hidden />
      </button>
      <h2 id="start-here-title" className="pr-10 text-[14px] font-bold text-[var(--text-primary)]">
        New here? Try these three things
      </h2>
      <p className="mb-3 text-[12px] text-[var(--text-secondary)]">Takes about two minutes.</p>
      <ol className="grid gap-2.5 lg:grid-cols-3 lg:gap-2">
        <Step n={1} title="Look up a company you know" body="Any US, Australian or Canadian stock we cover.">
          <StepButton onClick={goToSearch}>Search</StepButton>
        </Step>
        <Step
          n={2}
          title="Compare its fall with its usual fall"
          body={'On its page: “Current drawdown” beside “Typical drawdown”.'}
        >
          {/* The two figures sit at the top of every stock page, so the link only has to
              open one: the stock the reader last opened, or Apple before they have. */}
          <Link
            href={tickerToPath(compareTicker)}
            onClick={() => track('start_here', { step: 'compare', ticker: compareTicker })}
            className={STEP_ACTION}
          >
            Open {tickerToUrlParts(compareTicker).symbol} <span aria-hidden="true">→</span>
          </Link>
        </Step>
        {/* While free screens remain, step 3 is the real thing rather than a picture of it
            (owner, 2026-12-04): a ranked screen with full ratings. After that, the worked
            example still shows what a subscription adds. */}
        {freeRunsLeft > 0 ? (
          <Step
            n={3}
            title="Rank stocks with the screener"
            body={`Full ratings on any basket. You have ${freeRunsLeft} free ${freeRunsLeft === 1 ? 'screen' : 'screens'}.`}
          >
            <Link
              href="/run"
              onClick={() => track('start_here', { step: 'screener', free_left: freeRunsLeft })}
              className={STEP_ACTION}
            >
              Try it free <span aria-hidden="true">→</span>
            </Link>
          </Step>
        ) : (
        <Step n={3} title="See what a full rating looks like" body="Opens a worked example, Alphabet.">
          <StepButton
            onClick={() => {
              track('start_here', { step: 'example' });
              setExampleAsked(true);
              setExampleOpen(true);
            }}
          >
            Show me
          </StepButton>
        </Step>
        )}
      </ol>
      {/* Mounted only once asked for: the window checks the reader's plan as it mounts,
          and most readers never press "Show me". */}
      {exampleAsked && (
        <UpgradeDialog open={exampleOpen} onOpenChange={setExampleOpen} feature="Overall Rating" source="start_here" />
      )}
    </section>
  );
}

function Step({
  n,
  title,
  body,
  children,
}: {
  n: number;
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    // Phones: rows divided by a hairline, so the card stays short enough to leave the
    // search box on the first screen. Wide screens: three tinted columns.
    <li className="flex items-start gap-2.5 max-lg:border-t max-lg:border-[var(--border)] max-lg:pt-2.5 max-lg:first:border-t-0 max-lg:first:pt-0 lg:rounded-[var(--radius-sm)] lg:bg-[var(--bg-stripe)] lg:p-2.5">
      <span
        aria-hidden="true"
        className="flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-full bg-[var(--brand-mid)] text-[11px] font-extrabold text-white"
      >
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-semibold leading-snug text-[var(--text-primary)]">{title}</p>
        <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-secondary)]">{body}</p>
        {children}
      </div>
    </li>
  );
}

/** One look for every step's action, whether it is a button or a link. */
const STEP_ACTION =
  'mt-1.5 inline-block text-[12px] font-semibold text-[var(--brand-mid)] underline-offset-2 hover:text-[var(--brand-deep)] hover:underline';

function StepButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={STEP_ACTION}
    >
      {children} <span aria-hidden="true">→</span>
    </button>
  );
}

/** Counts a Stock Detail page toward the eight, for a free account. Renders nothing. */
export function CountStockForStartHere({ userId, ticker }: { userId: string; ticker: string }) {
  useEffect(() => {
    const s = readStartHere(userId);
    const next = withOpened(s, ticker);
    if (next === s) return;
    writeStartHere(userId, next);
    // The card's job is done: the reader has explored eight stocks on their own.
    if (!s.dismissed && next.opened.length === START_HERE_STOCKS) {
      track('start_here', { step: 'completed' });
    }
  }, [userId, ticker]);
  return null;
}
