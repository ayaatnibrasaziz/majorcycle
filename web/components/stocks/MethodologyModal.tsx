'use client';

import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

import {
  Dialog,
  DialogSheetContent,
  DialogSheetFine,
  DialogSheetHeader,
} from '@/components/ui/dialog';
import {
  CONFIDENCE_TIERS,
  HIGH_CONFIDENCE_FROM,
  PAYOFF_FULL_EVENTS,
  PAYOFF_FULL_RATIO,
  RATING_BANDS,
} from '@/lib/ratingDefinition';
import { PRESETS } from '@/lib/presets';
import { RATING_WEIGHTS, ZONE_DISPLAY, ZONE_ORDER } from '@/lib/ratings';

interface MethodologyModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Section heading: a brand-accent bar + bold label (mirrors the reference
 *  `.methodology-body h4` with its ::before accent). */
function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="flex items-center gap-2 mt-[18px] first:mt-0 mb-2 text-[13px] font-bold tracking-[-0.1px] text-[var(--text-primary)]">
      <span
        className="w-[3px] h-[14px] rounded-[2px] bg-[var(--brand-mid)] flex-shrink-0"
        aria-hidden="true"
      />
      {children}
    </h4>
  );
}

/**
 * Monospace formula block with a left brand accent (mirrors `.methodology-formula`).
 * Lines never wrap: a formula broken mid-term ("× \n0.40)") reads as two formulas, so
 * on a phone a long one scrolls sideways inside its box instead. Only while it actually
 * overflows is the box a keyboard stop (a region that scrolls must be reachable,
 * WCAG 2.1.1); on a wide screen it is plain text.
 */
function Formula({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const check = () => setScrolls(el.scrollWidth > el.clientWidth + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <pre
      ref={ref}
      tabIndex={scrolls ? 0 : undefined}
      className="font-[family-name:var(--font-mono)] text-[12px] leading-[1.55] whitespace-pre bg-[var(--bg-stripe)] border border-[var(--border)] border-l-[3px] border-l-[var(--brand-mid)] rounded-[var(--radius-sm)] px-3.5 py-2.5 my-2.5 text-[var(--text-primary)] overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-bright)]"
    >
      {children}
    </pre>
  );
}

/** The five composite rating tiers. Same hex as the reference grid; only the
 *  labels change to our compliant, advice-free vocabulary (design-system §4). */
// Ranges read from the ONE band table (lib/ratingDefinition.ts), so they cannot drift.
const TIERS = RATING_BANDS.map((b, i) => ({
  range: `${b.min}–${i === 0 ? 100 : RATING_BANDS[i - 1]!.min - 1}`,
  label: b.label,
  color: `var(--c-tier-${i + 1})`,
}));

/**
 * In-app scoring methodology, opened from the "Methodology" button in the Stock
 * Detail subnav. Explains what the signed-in user is looking at — the Overall
 * Rating and its three pillars, the rating tiers, and the Verdict price bands —
 * with the actual formulas. Visual parity with the reference methodology modal
 * (`reference/original-design.html:794`), content corrected to the current
 * (post-S3) engine. Static: the same general explainer on every stock.
 */
export function MethodologyModal({ open, onOpenChange }: MethodologyModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* The shared pop-up shell: a sheet from the bottom on a phone, centred (and
          wider than the default, for the formulas) from 768px. */}
      <DialogSheetContent data-methodology className="min-[768px]:w-[min(680px,calc(100vw-2rem))]">
        <DialogSheetHeader
          icon={
            <ShieldCheck
              className="w-[18px] h-[18px] text-[var(--brand-mid)] flex-shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
          }
          title="MajorCycle Scoring Methodology"
          description="How this stock is scored — every weight and formula shown."
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-[18px] min-[768px]:px-6 py-5 text-[13px] leading-[1.65] text-[var(--text-secondary)]">
          <SectionHeading>Overall Rating (0–100)</SectionHeading>
          <p className="mb-2.5">
            A composite score that blends three pillars of the analysis into a
            single number, designed to answer one question:{' '}
            <em>is this stock worth my attention right now?</em>
          </p>
          <Formula>{`Overall Rating = (Financial Health × ${(RATING_WEIGHTS.health / 100).toFixed(2)})
               + (Valuation × ${(RATING_WEIGHTS.valuation / 100).toFixed(2)})
               + (Cycle Payoff × ${(RATING_WEIGHTS.payoff / 100).toFixed(2)})`}</Formula>
          <p className="mb-2.5">
            <strong className="text-[var(--text-primary)]">Why these weights:</strong>{' '}
            Financial Health carries the largest weight because a strong business
            at a fair price tends to fare better over a full cycle than a fair
            business at a cheap price. Valuation is the timing input — where the
            price sits relative to its own historical drawdown band. Cycle Payoff
            is a reliability and reward-vs-risk tiebreaker.
          </p>

          <SectionHeading>Rating Tiers</SectionHeading>
          <div className="grid grid-cols-1 min-[560px]:grid-cols-5 gap-1.5 my-3">
            {TIERS.map((t) => (
              <div
                key={t.label}
                className="flex items-center justify-between gap-3 px-3 py-2 min-[560px]:block min-[560px]:px-1.5 min-[560px]:text-center rounded-[var(--radius-sm)] text-white"
                style={{ background: t.color }}
              >
                {/* ⚠️ `opacity-95` on both of these until 2026-08-22. It was never a
                    failure — white on the tier colours held 4.92 at worst — but it
                    was spending 0.4 of the margin the palette work had just bought,
                    for a 5% fade nobody can see. Fourth instance of the same shape
                    in one day: a colour that is correct at full strength, dimmed
                    below what it was measured at by something upstream. Recede with
                    a colour, never with transparency (CLAUDE.md 11q). Restores
                    5.31 / 5.33 / 5.31 / 9.51 across the five chips. */}
                <div className="font-[family-name:var(--font-mono)] text-[11px] font-semibold min-[560px]:mb-[3px]">
                  {t.range}
                </div>
                <div className="text-[9px] font-bold uppercase tracking-[0.6px] leading-tight">
                  {t.label}
                </div>
              </div>
            ))}
          </div>

          <SectionHeading>Financial Health (0–100)</SectionHeading>
          <p className="mb-2.5">
            Measures the underlying strength of the business across five pillars.
            Higher is better.
          </p>
          <Formula>{`Financial Health = (Profitability   × 0.30)
                 + (Balance Sheet  × 0.25)
                 + (Growth         × 0.20)
                 + (Cash Flow      × 0.15)
                 + (Shareholder    × 0.10)`}</Formula>
          <p className="mb-2.5">
            When a pillar has no data, it is{' '}
            <strong className="text-[var(--text-primary)]">left out and the
            remaining pillars are re-weighted</strong> — we never fill the gap
            with a fabricated middle score. If fewer than three of the five
            pillars have data, Financial Health is withheld and shown as{' '}
            <em>&ldquo;Not enough data&rdquo;</em>{' '}
            (this is why some banks and REITs, whose accounts don&apos;t fit the
            standard template, show that).
          </p>

          <SectionHeading>Valuation (0–100)</SectionHeading>
          <p className="mb-2.5">
            Starts as{' '}
            <strong className="text-[var(--text-primary)]">cycle position</strong>{' '}
            — how deep today&apos;s drawdown is versus the stock&apos;s{' '}
            <em>typical</em> drawdown — shown as a zone:{' '}
            <strong>{ZONE_ORDER.map((z) => ZONE_DISPLAY[z]).join(' · ')}</strong>.{' '}
            {ZONE_DISPLAY.STRETCHED} ends at the horizon&apos;s own fall threshold:{' '}
            {Math.abs(PRESETS.short.pullbackThreshold)}% on Short,{' '}
            {Math.abs(PRESETS.medium.pullbackThreshold)}% on Medium,{' '}
            {Math.abs(PRESETS.long.pullbackThreshold)}% on Long, and yours on Custom. The score that
            feeds the Overall Rating is then scaled by company quality, so a
            cheap-but-weak business can&apos;t score as a bargain:
          </p>
          <Formula>{`quality_factor  = 0.30 + 0.70 × (Financial Health / 100) ^ 1.5
Valuation score = raw cycle score × quality_factor`}</Formula>
          <p className="mb-2.5">
            The zone <em>label</em> always reflects the raw price position; only
            the <em>score</em> is quality-adjusted.
          </p>

          <SectionHeading>Cycle Payoff (0–100)</SectionHeading>
          <p className="mb-2.5">
            <strong className="text-[var(--text-primary)]">Not a measure of
            current price trend.</strong>{' '}
            It blends two things equally. How much history the pattern rests on:
            full marks need {PAYOFF_FULL_EVENTS} low and high points past this
            horizon&apos;s threshold, about ten years of trading. And how far the
            typical recovery has gone past the typical fall, after allowing for
            the climb back. A 50% fall followed by a 100% rise only gets back to
            the start, so it counts as 1×, not 2×. Full marks need the typical
            rise to hold {PAYOFF_FULL_RATIO} fall-sized climbs:
          </p>
          <Formula>{`history          = (low points + high points) ÷ ${PAYOFF_FULL_EVENTS}
rise past fall   = ln(1 + typical rise) ÷ ln(1 ÷ (1 + typical fall))
                   full marks at ${PAYOFF_FULL_RATIO}
Cycle Payoff     = average of the two, each capped at 100`}</Formula>
          <p className="mb-2.5">
            The confidence shown on the Verdict reads the same history: High
            from {HIGH_CONFIDENCE_FROM} low points, about {CONFIDENCE_TIERS[0].years} years.
          </p>
          <p className="mb-2.5">
            To see the actual shape and{' '}
            <strong className="text-[var(--text-primary)]">timing</strong> of
            recoveries, read the <strong>Drawdown Analysis</strong> and{' '}
            <strong>Profit Recovery</strong> charts in the Cycle section — the
            curves are the real signal; this score just compresses them.
          </p>

          <SectionHeading>Verdict Price Bands</SectionHeading>
          <p className="mb-2.5">
            Every price level on the Verdict card is back-solved from the rolling
            peak over your selected lookback window and the stock&apos;s
            historical cycle statistics:
          </p>
          <Formula>{`peak          = close ÷ (1 + drawdown / 100)
typical price = peak × (1 + typical_drawdown / 100)
entry zone    = typical price, down to 85% of the way
                toward the lower bound
lower bound   = peak × (1 + worst_drawdown / 100)`}</Formula>
        </div>

        <DialogSheetFine>
          Information only — not financial advice. Past performance does not
          indicate future results; always do your own research.
        </DialogSheetFine>
      </DialogSheetContent>
    </Dialog>
  );
}
