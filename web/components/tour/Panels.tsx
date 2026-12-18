'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CreditCard,
  Download,
  Filter,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TriangleAlert,
} from 'lucide-react';

import { SupportDialog } from '@/components/SupportDialog';
import { HookChart } from '@/components/tour/HookChart';
import { Button } from '@/components/ui/button';
import { SHEET_FINE_CLASS, SHEET_HEADER_CLASS } from '@/components/ui/dialog';
import { track } from '@/lib/analytics';
import type { BillingContext } from '@/lib/billingContextClient';
import { DENIAL_COPY, DISPUTE_ENDED_COPY } from '@/lib/denialCopy';
import { screensPhrase } from '@/lib/freeScreenOffer';
import {
  annualPerMonth,
  annualSavingPercent,
  CURRENCY_CODE_LABEL,
  CURRENCY_SYMBOL,
  PH_CARD_TIP_BODY,
  PH_CARD_TIP_LEAD,
  PRICE_TABLE,
} from '@/lib/pricing';
import { cyclePosition, healthColor, scoreColor, tierFromLabel } from '@/lib/ratings';
import type { BillingCurrency } from '@/lib/stripe';
import type { TourGroup } from '@/lib/tour/progress';
import type { RunResult } from '@/lib/types';
import { cn } from '@/lib/utils';

import { BackButton, Progress } from './Controls';

/*
 * The tour's four full windows: the opening two and the closing two. They wear the live
 * pop-ups' own shell (a sheet from the bottom on a phone, centred from 768px) but are not
 * Radix dialogs: Radix marks the page beneath `aria-hidden` while React is still hydrating
 * it, and it would fight the tour's own hold on clicks and focus.
 */
function Panel({
  icon,
  title,
  description,
  children,
  foot,
  fine,
  step,
}: {
  icon: ReactNode;
  title: string;
  description: ReactNode;
  children: ReactNode;
  foot?: ReactNode;
  fine?: ReactNode;
  step: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-panel-title"
      aria-describedby="tour-panel-sub"
      tabIndex={-1}
      className="tour-panel"
      data-tour-panel={step}
    >
      <div className={cn(SHEET_HEADER_CLASS, 'pr-[18px]')}>
        <h2
          id="tour-panel-title"
          className="flex items-center gap-2 text-[17px] font-bold tracking-tight text-[var(--text-primary)]"
        >
          <span className="flex-shrink-0 text-[var(--brand-mid)]" aria-hidden="true">
            {icon}
          </span>
          {title}
        </h2>
        <p id="tour-panel-sub" className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
          {description}
        </p>
      </div>
      <div className="tour-panel-body">{children}</div>
      {foot && <div className="tour-panel-foot">{foot}</div>}
      {fine && <div className={SHEET_FINE_CLASS}>{fine}</div>}
    </div>
  );
}

const ICON = 'h-5 w-5';

/** Step 1. */
export function HookPanel({ onNext, onLater }: { onNext: () => void; onLater: () => void }) {
  return (
    <Panel
      step={1}
      icon={<TrendingDown className={ICON} strokeWidth={2} />}
      title="Good companies fall too"
      description="Even strong businesses drop 40% or more. Many come back. Some don’t."
      foot={
        <>
          <Progress step={1} onLater={onLater} />
          <div className="mt-2.5 flex justify-end">
            <Button onClick={onNext}>
              Next <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </>
      }
    >
      <HookChart />
      <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">Meta Platforms, weekly closes. Real prices.</p>
    </Panel>
  );
}

const PLAN = [
  ['Run your first screen', 'A whole market, scored and ranked'],
  ['Two tips to sharpen it', 'Keep the strong ones, find the deepest falls'],
  ['Read one stock’s history', 'How far it fell before, and how it came back'],
] as const;

/** Step 2. */
export function PlanPanel({
  group,
  freeLeft,
  companies,
  onNext,
  onBack,
  onLater,
}: {
  group: TourGroup;
  freeLeft: number;
  companies: number | null;
  onNext: () => void;
  onBack: () => void;
  onLater: () => void;
}) {
  const example = group === 'none' || group === 'hold';
  const note =
    group === 'paid'
      ? 'Included in your plan'
      : group === 'none'
        ? 'You’ve used your free screens, so we’ll use a real example. It costs nothing.'
        : group === 'hold'
          ? 'Your plan is on hold, so we’ll use a real example. It costs nothing.'
          : `Uses 1 of your ${screensPhrase(freeLeft)}`;
  const stats: Array<[string, string]> = [
    ['3', 'markets'],
    ['3', 'checks on each'],
  ];
  if (companies) stats.unshift([companies.toLocaleString('en-US'), 'companies']);
  return (
    <Panel
      step={2}
      icon={<Sparkles className={ICON} strokeWidth={2} />}
      title="Your first shortlist in three minutes"
      description="You decide. We do the digging."
      foot={
        <>
          <Progress step={2} onLater={onLater} />
          <div className="mt-2.5 flex items-center justify-between gap-3">
            <BackButton onClick={onBack} />
            <Button onClick={onNext} className="min-w-0">
              {example ? 'Show me with an example' : 'Run my first screen'}
              <ArrowRight className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
            </Button>
          </div>
          <p className="mt-1.5 text-right text-[11px] leading-snug text-[var(--text-muted)]">{note}</p>
        </>
      }
    >
      <ol className="m-0 list-none p-0">
        {PLAN.map(([title, sub], i) => (
          <li key={title} className="tour-plan-row">
            <span className="tour-plan-n">{i + 1}</span>
            <span>
              <span className="block text-[14px] font-semibold text-[var(--text-primary)]">{title}</span>
              <span className="mt-px block text-[12px] text-[var(--text-muted)]">{sub}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="tour-stats mt-2">
        {stats.map(([n, label]) => (
          <div key={label} className="tour-stat">
            <div className="tour-stat-n">{n}</div>
            <div className="tour-stat-l">{label}</div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

const PERKS = (companies: number | null) =>
  [
    { Icon: Filter, title: 'Screens without limits', body: 'Any market, any time frame, as often as you like.' },
    {
      Icon: ShieldCheck,
      title: 'The Verdict and scorecard on every stock',
      body: companies
        ? `All ${companies.toLocaleString('en-US')} companies, not just the ones you screen.`
        : 'Every company we cover, not just the ones you screen.',
    },
    { Icon: RefreshCw, title: 'Fresh every night', body: 'Prices and scores update after each market closes.' },
    { Icon: Download, title: 'Reports you keep', body: 'Download any stock as an interactive report.' },
  ] as const;

/** Step 16: what the full plan adds, shown on the stock they have just read. */
export function ValuePanel({
  paid,
  symbol,
  row,
  companies,
  onNext,
  onBack,
}: {
  paid: boolean;
  symbol: string;
  row: RunResult | null;
  companies: number | null;
  onNext: () => void;
  onBack: () => void;
}) {
  const cycle = row ? cyclePosition(row.currentDrawdownPct, row.lowerBound) : null;
  const bars = row
    ? [
        { label: 'Health', value: row.financialHealthScore, colour: healthColor(row.financialHealthScore) },
        { label: 'Valuation', value: row.valuationScore, colour: scoreColor(row.valuationScore) },
        { label: 'Cycle position', value: cycle, colour: 'var(--brand-mid)' },
      ]
    : [];
  return (
    <Panel
      step={16}
      icon={<Sparkles className={ICON} strokeWidth={2} />}
      title={paid ? 'All of this is yours' : 'What the full plan adds'}
      description={
        paid
          ? 'Here’s what your plan opens up, on the stock you just read.'
          : 'You’ve used the method on one stock. Here’s what opens up on every one.'
      }
      foot={
        <div className="flex items-center justify-between gap-3">
          <BackButton onClick={onBack} />
          <Button onClick={onNext}>
            {paid ? 'Finish' : 'See the plans'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      }
    >
      <Progress step={16} />
      {row && (
        <div className="tour-peek" data-tour-peek>
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 text-[12px] text-[var(--text-muted)]">
              <span className="font-[family-name:var(--font-mono)] text-[13px] font-bold text-[var(--brand-deep)]">
                {symbol}
              </span>
              {paid ? ' · its scores' : ' · the scores behind the locks'}
            </span>
            <span className="inline-flex flex-shrink-0 items-center gap-1.5">
              <span className="font-[family-name:var(--font-mono)] text-[14px] font-bold text-[var(--text-primary)]">
                {row.overallRating}
              </span>
              <span className={`tier-badge tier-badge--${tierFromLabel(row.overallLabel)}`}>{row.overallLabel}</span>
            </span>
          </div>
          {bars.map((b) => (
            <div key={b.label} className="tour-bar">
              <span className="tour-bar-l">{b.label}</span>
              <span className="tour-bar-track">
                <span className="tour-bar-fill" style={{ width: `${b.value ?? 0}%`, background: b.colour }} />
              </span>
              <b className="tour-bar-n">
                {b.value == null ? '—' : b.label === 'Cycle position' ? `${Math.round(b.value)}%` : Math.round(b.value)}
              </b>
            </div>
          ))}
          <p className="mt-2.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">The Verdict</strong>
            {' explains why, in plain English: what is strong, what is risky, what to watch.'}
          </p>
        </div>
      )}
      <ul className="m-0 list-none p-0">
        {PERKS(companies).map(({ Icon, title, body }) => (
          <li key={title} className="tour-perk">
            <span className="tour-perk-icon" aria-hidden="true">
              <Icon className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <span>
              <span className="block text-[13px] font-bold text-[var(--text-primary)]">{title}</span>
              <span className="mt-px block text-[12px] leading-snug text-[var(--text-secondary)]">{body}</span>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export interface Recap {
  scored: number | null;
  good: number | null;
  symbol: string;
  fall: number | null;
}

function RecapBoxes({ recap }: { recap: Recap }) {
  const boxes: Array<[string, string, string]> = [];
  if (recap.scored) boxes.push([recap.scored.toLocaleString('en-US'), 'companies checked', 'ink']);
  if (recap.good) boxes.push([recap.good.toLocaleString('en-US'), 'Constructive or better', 'good']);
  if (recap.fall != null && recap.fall < 0) boxes.push([`−${Math.abs(Math.round(recap.fall))}%`, `${recap.symbol} below its high`, 'down']);
  if (boxes.length === 0) return null;
  return (
    <div className="tour-stats my-3">
      {boxes.map(([n, label, tone]) => (
        <div key={label} className="tour-stat">
          <div className={`tour-stat-n tour-stat-n--${tone}`}>{n}</div>
          <div className="tour-stat-l">{label}</div>
        </div>
      ))}
    </div>
  );
}

const money = (amount: number, currency: BillingCurrency) =>
  `${CURRENCY_SYMBOL[currency]}${amount % 1 === 0 ? amount : amount.toFixed(2)}`;

/** Step 17 for a reader who can take a plan. `ctx` is undefined while it loads, null if it could not. */
export function OfferPanel({
  group,
  ctx,
  freeLeft,
  recap,
  onBack,
  onStay,
  onCheckout,
}: {
  group: TourGroup;
  ctx: BillingContext | null | undefined;
  freeLeft: number;
  recap: Recap;
  onBack: () => void;
  onStay: () => void;
  /** The tour is finished just before the reader leaves for Stripe. */
  onCheckout: () => void;
}) {
  const [plan, setPlan] = useState<'monthly' | 'annual'>('monthly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Back from Stripe's page can bring this one back exactly as it was left: free the button.
  useEffect(() => {
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) setBusy(false);
    };
    window.addEventListener('pageshow', restored);
    return () => window.removeEventListener('pageshow', restored);
  }, []);

  const trialUsed = ctx?.trialUsed ?? group === 'back';
  const returning = ctx?.reason === 'canceled' || group === 'back';
  const currency = ctx?.currency ?? null;
  const prices = currency ? PRICE_TABLE[currency] : null;

  async function checkout() {
    if (!currency || !prices) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok || !data?.url) {
        setError(data?.error ?? 'Something went wrong. Please try again.');
        setBusy(false);
        return;
      }
      const value = prices[plan];
      track('begin_checkout', {
        plan,
        currency: currency.toUpperCase(),
        value,
        items: [{ item_id: `majorcycle_${plan}`, item_name: `MajorCycle ${plan}`, price: value, quantity: 1 }],
      });
      onCheckout();
      window.location.href = data.url;
    } catch {
      setError('Network error. Please check your connection and try again.');
      setBusy(false);
    }
  }

  return (
    <Panel
      step={17}
      icon={<Sparkles className={ICON} strokeWidth={2} />}
      title={!trialUsed ? 'Try it all free for 7 days' : returning ? 'Pick up where you left off' : 'Get all of it, without limits'}
      description={
        !trialUsed
          ? 'Everything on the last page, unlimited. No charge if you cancel before day 7.'
          : returning
            ? 'Subscribe and everything on the last page comes straight back.'
            : 'Subscribe and everything on the last page is yours.'
      }
      fine={
        <>
          {trialUsed && 'Your free trial was used on this account, so this starts a paid plan. '}
          {currency && `Prices in ${CURRENCY_CODE_LABEL[currency]}. `}
          No refunds — cancel any time and your plan runs to the end of the paid period. Information only — not financial
          advice.
        </>
      }
    >
      <div className="flex items-center gap-3">
        <BackButton onClick={onBack} />
        <Progress step={17} />
      </div>
      <RecapBoxes recap={recap} />
      {ctx === undefined ? (
        <div className="flex h-[150px] items-center justify-center gap-2 text-[13px] text-[var(--text-muted)]" role="status">
          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Checking your plan…
        </div>
      ) : currency && prices ? (
        <>
          <div role="group" aria-label="Billing period" className="grid grid-cols-2 gap-2">
            {(['monthly', 'annual'] as const).map((key) => (
              <button key={key} type="button" aria-pressed={plan === key} onClick={() => setPlan(key)} className="tour-price">
                <span className="tour-price-name">
                  {key === 'monthly' ? 'Monthly' : 'Annual'}
                  {key === 'annual' && <span className="tour-price-save">{`Save ${annualSavingPercent(currency)}%`}</span>}
                </span>
                <span className="tour-price-n">
                  {money(prices[key], currency)}
                  <small>{key === 'monthly' ? '/month' : '/year'}</small>
                </span>
                <span className="tour-price-note">
                  {key === 'monthly' ? 'Billed monthly' : `${money(annualPerMonth(currency), currency)} a month`}
                </span>
              </button>
            ))}
          </div>
          {error && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--status-danger-tint-strong)] bg-[var(--status-danger-tint)] px-3 py-2.5 text-[12.5px] leading-relaxed text-[var(--status-danger-ink)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={2} aria-hidden="true" />
              <p>{error}</p>
            </div>
          )}
          <Button size="lg" className="mt-3 w-full" onClick={checkout} disabled={busy}>
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Redirecting to checkout…
              </>
            ) : trialUsed ? (
              'Subscribe'
            ) : (
              'Start 7-day free trial'
            )}
          </Button>
          {currency === 'php' && (
            <div className="mt-3 flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--brand-light-border)] bg-[var(--brand-light)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--brand-deep)]">
              <CreditCard className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--brand-mid)]" strokeWidth={2} aria-hidden="true" />
              <p>
                <strong>{PH_CARD_TIP_LEAD}</strong> {PH_CARD_TIP_BODY}
              </p>
            </div>
          )}
        </>
      ) : (
        <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
          The plans could not be loaded just now. You can see them any time on your Account page.
        </p>
      )}
      <p className="mt-2.5 text-center text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
        {trialUsed ? 'Not today?' : 'Not ready to add a card?'}{' '}
        <button
          type="button"
          onClick={onStay}
          className="tour-link"
        >
          {freeLeft > 0 ? `Keep exploring free · ${freeLeft} ${freeLeft === 1 ? 'screen' : 'screens'} left` : 'Keep browsing free'}
        </button>
      </p>
    </Panel>
  );
}

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });

/** Step 17 for a reader who already has the full plan: no sale. */
export function AllSetPanel({
  ctx,
  recap,
  onBack,
  onFinish,
}: {
  ctx: BillingContext | null | undefined;
  recap: Recap;
  onBack: () => void;
  onFinish: () => void;
}) {
  const ends = ctx?.endsAt ? day(ctx.endsAt) : null;
  const line =
    ctx?.status === 'trialing'
      ? ends
        ? `Your 7-day trial is on and ends on ${ends}. `
        : 'Your 7-day trial is on. '
      : ends
        ? `Your plan runs until ${ends}. `
        : '';
  return (
    <Panel
      step={17}
      icon={<Check className={ICON} strokeWidth={2.4} />}
      title="You’re all set"
      description={`${line}Everything in the tour is yours.`}
      fine="Replay any time: Account → Take the tour. Information only — not financial advice."
    >
      <div className="flex items-center gap-3">
        <BackButton onClick={onBack} />
        <Progress step={17} />
      </div>
      <RecapBoxes recap={recap} />
      <p className="my-3 text-[13px] leading-relaxed text-[var(--text-secondary)]">
        Next, try a screen of your own: another market, another horizon. Your list is waiting on the Screener.
      </p>
      <Button size="lg" className="w-full" onClick={onFinish}>
        Finish <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </Panel>
  );
}

/** Step 17 for a plan with something to fix: what is wrong, and the one button that fixes it. */
export function HoldPanel({
  ctx,
  onBack,
  onDone,
  onLeave,
}: {
  ctx: BillingContext | null | undefined;
  onBack: () => void;
  /** Finish and stay in the app (the Account page). */
  onDone: () => void;
  /** Finish without moving: a form is about to leave for Stripe. */
  onLeave: () => void;
}) {
  const [support, setSupport] = useState(false);
  // Contact support opens from here: the tour steps behind it (tour.css).
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('[data-tour-root]');
    if (!root || !support) return;
    root.dataset.support = 'open';
    document.documentElement.dataset.tourSupport = 'open';
    return () => {
      delete root.dataset.support;
      delete document.documentElement.dataset.tourSupport;
    };
  }, [support]);
  const reason = ctx?.reason ?? null;
  const copy =
    ctx?.disputeEnded
      ? DISPUTE_ENDED_COPY
      : ((reason && DENIAL_COPY[reason]) ?? {
          title: 'Your plan needs a moment of attention',
          body: 'Your Account page says what to do to bring the scores back.',
        });
  const contact = ctx?.billingBlocked || reason === 'billing_blocked';
  return (
    <Panel
      step={17}
      icon={<TriangleAlert className={ICON} strokeWidth={2} />}
      title={copy.title}
      description={copy.body}
      fine="Replay any time: Account → Take the tour. Information only — not financial advice."
    >
      <div className="mb-4 flex items-center gap-3">
        <BackButton onClick={onBack} />
        <Progress step={17} />
      </div>
      {ctx === undefined ? (
        <Button size="lg" variant="secondary" className="w-full" disabled>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Checking your plan…
        </Button>
      ) : contact ? (
        <Button size="lg" className="w-full" onClick={() => setSupport(true)}>
          Contact us
        </Button>
      ) : reason === 'payment_failed' ? (
        <form action="/api/portal" method="post" onClickCapture={onLeave}>
          <Button type="submit" size="lg" className="w-full">
            Update my card
          </Button>
        </form>
      ) : (
        <Button asChild size="lg" className="w-full">
          <Link href="/account" onClick={onLeave}>
            {reason === 'setup_incomplete' ? 'Finish setting up' : reason === 'subscription_paused' ? 'Resume my plan' : 'Go to your account'}
          </Link>
        </Button>
      )}
      <p className="mt-2.5 text-center text-[12px] leading-relaxed text-[var(--text-secondary)]">
        {/* The paused words already say browsing stays theirs: say the one thing they don't. */}
        {reason === 'subscription_paused' ? 'You don’t need to buy a new plan.' : 'Browsing, charts and financials stay open meanwhile.'}{' '}
        <button type="button" onClick={onDone} className="tour-link">
          Finish the tour
        </button>
      </p>
      <SupportDialog
        open={support}
        onOpenChange={(open) => {
          setSupport(open);
        }}
        defaultName={ctx?.displayName ?? ''}
        defaultEmail={ctx?.email ?? ''}
        description={ctx?.disputeEnded ? DISPUTE_ENDED_COPY.support : undefined}
      />
    </Panel>
  );
}
